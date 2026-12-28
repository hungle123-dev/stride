import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, onSessionChange, retryTransient, setSession } from './api-client.ts'

const user = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER' as const,
  permissions: [],
  emailVerified: true,
}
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
    calls.tokens.push(auth)
    return auth === 'Bearer fresh' ? Response.json({ ok: true }) : problem(401, 'UNAUTHENTICATED')
  })
  return calls
}

describe('api client', () => {
  it('WEB-06: refreshes on 401 and retries once with the new token', async () => {
    const calls = fakeServer()
    setSession({ accessToken: 'stale', user })

    await expect(apiRequest('/me')).resolves.toEqual({ ok: true })

    expect(calls.refresh).toBe(1)
    expect(calls.tokens).toEqual(['Bearer stale', 'Bearer fresh'])
  })

  it('WEB-06: does not resend a request as the account another tab switched to', async () => {
    const calls = fakeServer()
    setSession({ accessToken: 'stale', user: { ...user, id: 'someone-else' } })

    await expect(apiRequest('/me/cart', { method: 'POST' })).rejects.toMatchObject({
      code: 'SESSION_CHANGED',
    })

    expect(calls.tokens).toEqual(['Bearer stale'])
  })

  it('WEB-08: a lost connection reads in Vietnamese and is still worth retrying', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    const error = await apiRequest('/products').catch((e: unknown) => e as Error)

    expect(error).toMatchObject({ code: 'NETWORK_ERROR', message: /Không kết nối được/ })
    expect(retryTransient(0, error as Error)).toBe(true)
  })

  it('WEB-06: concurrent 401s share one refresh', async () => {
    const calls = fakeServer()
    setSession({ accessToken: 'stale', user })

    await Promise.all([apiRequest('/me'), apiRequest('/me/addresses'), apiRequest('/me')])

    expect(calls.refresh).toBe(1)
  })

  it('WEB-06: a failed refresh signs out and surfaces the 401', async () => {
    fakeServer({ refreshFails: true })
    setSession({ accessToken: 'stale', user })
    const seen: unknown[] = []
    const stop = onSessionChange((next) => seen.push(next))

    await expect(apiRequest('/me')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })

    expect(seen).toEqual([null])
    stop()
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

    const error = await apiRequest('/cart').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      detail: 'Size 42 chỉ còn 1.',
      details: [{ skuId: 'k42', maxQuantity: 1 }],
      errors: [],
    })
  })

  it('NFR-07: reuses the product response fetched early by the page, only once', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => Response.json({ from: 'late' }))
    window.strideEarly = {
      path: '/api/v1/products/giay-a',
      response: Promise.resolve(Response.json({ from: 'early' })),
    }

    await expect(apiRequest('/products/giay-b')).resolves.toEqual({ from: 'late' })
    await expect(apiRequest('/products/giay-a')).resolves.toEqual({ from: 'early' })
    await expect(apiRequest('/products/giay-a')).resolves.toEqual({ from: 'late' })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(window.strideEarly).toBeUndefined()
  })

  it('NFR-07: an early error response surfaces like a normal one', async () => {
    window.strideEarly = {
      path: '/api/v1/products/khong-co',
      response: Promise.resolve(problem(404, 'NOT_FOUND')),
    }

    await expect(apiRequest('/products/khong-co')).rejects.toMatchObject({ status: 404 })
  })
})
