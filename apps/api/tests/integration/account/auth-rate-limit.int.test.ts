import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { hashPassword } from '../../../src/modules/account/infra/password.ts'
import { login } from '../../../src/modules/account/services/auth.service.ts'
import { AppError } from '../../../src/shared/infra/app-error.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()
const email = 'an@example.com'
const password = 'Chay-bo-moi-sang-7'
const wrong = { email, password: 'sai-mat-khau-1' }

beforeEach(async () => {
  await resetDatabase()
  await makeUser({ email, passwordHash: await hashPassword(password) })
})
afterAll(async () => {
  await prisma.$disconnect()
})

const post = (body: Record<string, unknown>) => request(app).post('/api/v1/auth/login').send(body)

/** Gọi thẳng service để đổi IP và thời điểm; trả mã lỗi hoặc 'OK'. */
async function attempt(pw: string, ip: string, now: Date): Promise<string> {
  try {
    await login({ input: { email, password: pw }, client: { ip, userAgent: null }, now })
    return 'OK'
  } catch (error) {
    if (error instanceof AppError) return error.code
    throw error
  }
}

describe('login rate limit', () => {
  it('NFR-05: TC-SEC-05 the 6th attempt in 15 minutes gets 429 with Retry-After', async () => {
    for (let i = 0; i < 5; i += 1) expect((await post(wrong)).status).toBe(401)

    const blocked = await post(wrong)

    expect(blocked.status).toBe(429)
    expect(blocked.body.code).toBe('TOO_MANY_REQUESTS')
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(890)
    expect(Number(blocked.headers['retry-after'])).toBeLessThanOrEqual(900)
    // Đúng mật khẩu cũng phải chờ: nếu không, kẻ dò chỉ cần thử tiếp tới khi lọt
    expect((await post({ email, password })).status).toBe(429)
  })

  it('NFR-05: counts per email and IP, and resets after the window', async () => {
    const t0 = new Date('2026-12-22T10:00:00.000Z')
    for (let i = 0; i < 5; i += 1) await attempt('sai-mat-khau-1', '203.0.113.1', t0)

    expect(await attempt(password, '203.0.113.1', t0)).toBe('TOO_MANY_REQUESTS')
    expect(await attempt(password, '198.51.100.2', t0)).toBe('OK')
    expect(await attempt(password, '203.0.113.1', new Date(t0.getTime() + 15 * 60_000 + 1))).toBe(
      'OK',
    )
  })

  it('NFR-05: a successful login clears the counter', async () => {
    const now = new Date('2026-12-22T10:00:00.000Z')
    for (let i = 0; i < 4; i += 1) await attempt('sai-mat-khau-1', '203.0.113.1', now)
    expect(await attempt(password, '203.0.113.1', now)).toBe('OK')

    const results = []
    for (let i = 0; i < 5; i += 1) results.push(await attempt('sai-mat-khau-1', '203.0.113.1', now))

    expect(results).toEqual(Array(5).fill('INVALID_CREDENTIALS'))
  })

  it('NFR-05: concurrent attempts cannot slip past the limit', async () => {
    const now = new Date('2026-12-22T10:00:00.000Z')

    const results = await Promise.all(
      Array.from({ length: 10 }, () => attempt('sai-mat-khau-1', '203.0.113.1', now)),
    )

    expect(results.filter((r) => r === 'INVALID_CREDENTIALS')).toHaveLength(5)
    expect(results.filter((r) => r === 'TOO_MANY_REQUESTS')).toHaveLength(5)
  })
})
