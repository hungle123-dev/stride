import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { verifyPassword } from '../../../src/modules/account/infra/password.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { hashToken, verifyAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const body = { email: 'an@example.com', password: 'Chay-bo-moi-sang-7', fullName: 'Nguyễn An' }
const register = (data: Record<string, unknown>) =>
  request(app).post('/api/v1/auth/register').set('User-Agent', 'vitest').send(data)

/** Giá trị cookie stride_rt trong header Set-Cookie. */
function refreshCookie(res: request.Response): string {
  const header = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
  const cookie = header.find((c) => c.startsWith('stride_rt='))
  expect(cookie).toBeDefined()
  return cookie as string
}

describe('POST /api/v1/auth/register', () => {
  it('FR-AUTH-01: creates a customer and signs them in', async () => {
    const res = await register(body)

    expect(res.status).toBe(201)
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: 'an@example.com',
      fullName: 'Nguyễn An',
      role: 'CUSTOMER',
      emailVerified: false,
      permissions: [],
    })
    expect(await verifyAccessToken(res.body.accessToken, new Date())).toEqual({
      userId: res.body.user.id,
      role: 'CUSTOMER',
      sessionId: expect.any(String),
    })
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'an@example.com' } })
    expect(await verifyPassword(user.passwordHash, body.password)).toBe(true)
  })

  it('FR-AUTH-02: sets a hardened refresh cookie and stores only its hash', async () => {
    const res = await register(body)

    const cookie = refreshCookie(res)
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/Secure/)
    expect(cookie).toMatch(/SameSite=Strict/)
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/)
    const token = decodeURIComponent(cookie.split(';')[0]!.slice('stride_rt='.length))
    const [row] = await prisma.refreshToken.findMany()
    expect(row).toMatchObject({ tokenHash: hashToken(token), userAgent: 'vitest', revokedAt: null })
    expect(JSON.stringify(row)).not.toContain(token)
    expect(res.body).not.toHaveProperty('refreshToken')
  })

  it('FR-AUTH-07: TC-SEC-03 a role field is rejected and nothing is created', async () => {
    const res = await register({ ...body, role: 'ADMIN' })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
    expect(await prisma.user.count()).toBe(0)
  })

  it('FR-AUTH-01: answers 409 EMAIL_TAKEN for the same email in another case', async () => {
    await register(body)

    const res = await register({ ...body, email: 'AN@Example.com' })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('EMAIL_TAKEN')
    expect(await prisma.user.count()).toBe(1)
  })

  it('FR-AUTH-01: two simultaneous sign-ups with one email create one user', async () => {
    const results = await Promise.all([register(body), register(body)])

    expect(results.map((r) => r.status).toSorted()).toEqual([201, 409])
    expect(await prisma.user.count()).toBe(1)
  })

  it('FR-AUTH-01: rejects a common password', async () => {
    const res = await register({ ...body, password: 'password1' })

    expect(res.status).toBe(400)
    expect(res.body.errors).toEqual([{ path: 'password', message: expect.any(String) }])
  })

  it.each(['Bấm http://xau.example', 'Xem www.xau.example', 'An\nChúc mừng'])(
    'FR-AUTH-01: a name that could carry a link into our mail is refused: %j',
    async (fullName) => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'an@example.com', password: 'mat-khau-moi-2026', fullName })

      expect(response.status).toBe(400)
    },
  )
})
