import { afterEach, describe, expect, it, vi } from 'vitest'
import { login } from './auth.ts'
import { ApiError, apiGet, onSessionChange, setSession } from './client.ts'

const user = { id: 'u1', email: 'an@example.com', fullName: 'Nguyễn An', role: 'CUSTOMER' as const }
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ status, code, title: code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

/**
 * Server giả: /me chỉ nhận token `fresh`; /auth/refresh cấp `fresh` (hoặc 401 nếu
 * `refreshFails`). Trả về số lần gọi refresh và các token /me đã thấy.
 */
function fakeServer({ refreshFails = false } = {}) {
  const calls = { refresh: 0, tokens: [] as (string | null)[] }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input)
    const auth = new Headers(init?.headers).get('Authorization')
    if (path === '/api/v1/auth/refresh') {
      calls.refresh += 1
      await new Promise((resolve) => setTimeout(resolve, 10))
      return refreshFails
        ? problem(401, 'UNAUTHENTICATED')
        : Response.json({ accessToken: 'fresh', user })
    }
    if (path === '/api/v1/auth/login') return problem(401, 'INVALID_CREDENTIALS')
    calls.tokens.push(auth)
    return auth === 'Bearer fresh' ? Response.json({ ok: true }) : problem(401, 'UNAUTHENTICATED')
  })
  return calls
}

describe('api client', () => {
  it('WEB-06: refreshes on 401 and retries once with the new token', async () => {
    const calls = fakeServer()
    setSession({ accessToken: 'stale', user })

    await expect(apiGet('/me')).resolves.toEqual({ ok: true })

    expect(calls.refresh).toBe(1)
    expect(calls.tokens).toEqual(['Bearer stale', 'Bearer fresh'])
  })

  it('WEB-06: concurrent 401s share one refresh', async () => {
    const calls = fakeServer()
    setSession({ accessToken: 'stale', user })

    await Promise.all([apiGet('/me'), apiGet('/me/addresses'), apiGet('/me')])

    expect(calls.refresh).toBe(1)
  })

  it('WEB-06: a failed refresh signs out and surfaces the 401', async () => {
    fakeServer({ refreshFails: true })
    setSession({ accessToken: 'stale', user })
    const seen: unknown[] = []
    const stop = onSessionChange((next) => seen.push(next))

    await expect(apiGet('/me')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })

    expect(seen).toEqual([null])
    stop()
  })

  it('WEB-06: a wrong password does not trigger a refresh', async () => {
    const calls = fakeServer()

    await expect(login({ email: 'an@example.com', password: 'x' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    })

    expect(calls.refresh).toBe(0)
  })

  it('WEB-06: keeps the access token out of web storage', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ accessToken: 'secret-token', user }),
    )

    await login({ email: 'an@example.com', password: 'Chay-bo-moi-sang-7' })

    const stored = [localStorage, sessionStorage].flatMap((storage) =>
      Object.keys(storage).map((key) => storage.getItem(key)),
    )
    expect(stored.join()).not.toContain('secret-token')
    expect(document.cookie).not.toContain('secret-token')
  })

  it('WEB-08: keeps the detail and business data of a problem response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 409,
          code: 'INSUFFICIENT_STOCK',
          title: 'Không đủ hàng',
          detail: 'Size 42 chỉ còn 1.',
          errors: [{ skuId: 'k42', maxQuantity: 1 }, 'not-an-object'],
        }),
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    )

    const error = await apiGet('/cart').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      detail: 'Size 42 chỉ còn 1.',
      details: [{ skuId: 'k42', maxQuantity: 1 }],
      errors: [],
    })
  })
})
