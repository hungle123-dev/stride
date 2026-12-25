import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { login } from './auth-api.ts'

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

/** Đăng nhập luôn sai mật khẩu; đếm số lần gọi refresh. */
function fakeServer() {
  const calls = { refresh: 0 }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    if (String(input) === '/api/v1/auth/refresh') calls.refresh += 1
    return problem(401, 'INVALID_CREDENTIALS')
  })
  return calls
}

describe('auth api', () => {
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
})
