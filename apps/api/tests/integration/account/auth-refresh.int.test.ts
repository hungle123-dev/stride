import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { config } from '../../../src/config.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { hashToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'

const app = createApp()
const origin = new URL(config.WEB_ORIGIN).origin

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

/** Giá trị cookie stride_rt mà phản hồi đặt; '' nếu phản hồi xoá cookie. */
function cookieValue(res: request.Response): string | undefined {
  const header = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
  const cookie = header.find((c) => c.startsWith('stride_rt='))
  return cookie?.split(';')[0]?.slice('stride_rt='.length)
}

async function signUp(email = 'an@example.com'): Promise<string> {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, password: 'Chay-bo-moi-sang-7', fullName: 'Nguyễn An' })
  return cookieValue(res) ?? ''
}

const refresh = (token?: string, from: string | null = origin) => {
  const req = request(app).post('/api/v1/auth/refresh')
  if (from !== null) req.set('Origin', from)
  return token === undefined ? req : req.set('Cookie', `stride_rt=${token}`)
}

const activeTokens = () => prisma.refreshToken.count({ where: { revokedAt: null } })

/** Đẩy mọi lần xoay token về quá khoảng ân hạn. */
const ageRotations = () =>
  prisma.refreshToken.updateMany({
    where: { revokedAt: { not: null } },
    data: { revokedAt: new Date(Date.now() - 60_000) },
  })

describe('POST /api/v1/auth/refresh', () => {
  it('FR-AUTH-04: rotates the token within the same family', async () => {
    const first = await signUp()

    const res = await refresh(first)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      accessToken: expect.any(String),
      user: expect.objectContaining({ email: 'an@example.com' }),
    })
    const second = cookieValue(res) ?? ''
    expect(second).not.toBe(first)
    const old = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(first) },
    })
    const next = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(second) },
    })
    expect(old.revokedAt).not.toBeNull()
    expect(old.replacedById).toBe(next.id)
    expect(next.familyId).toBe(old.familyId)
    expect(next.revokedAt).toBeNull()
  })

  it('FR-AUTH-04: TC-SEC-04 reusing a rotated token revokes the whole family', async () => {
    const first = await signUp()
    const otherDevice = await signUp('binh@example.com')
    const second = cookieValue(await refresh(first)) ?? ''
    await ageRotations()

    const reuse = await refresh(first)

    expect(reuse.status).toBe(401)
    expect(reuse.body.code).toBe('TOKEN_REUSED')
    expect(cookieValue(reuse)).toBe('')
    expect((await refresh(second)).body.code).toBe('TOKEN_REUSED')
    expect((await refresh(otherDevice)).status).toBe(200)
  })

  it('FR-AUTH-04: two tabs refreshing with one token at once both stay signed in', async () => {
    const first = await signUp()

    const results = await Promise.all([refresh(first), refresh(first)])

    expect(results.map((r) => r.status)).toEqual([200, 200])
    for (const res of results) expect((await refresh(cookieValue(res))).status).toBe(200)
  })

  it('FR-AUTH-04: the grace period does not revive a signed-out session', async () => {
    const first = await signUp()
    const second = cookieValue(await refresh(first)) ?? ''
    await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', origin)
      .set('Cookie', `stride_rt=${second}`)

    expect((await refresh(first)).body.code).toBe('TOKEN_REUSED')
    expect(await activeTokens()).toBe(0)
  })

  it('FR-AUTH-04: answers 401 UNAUTHENTICATED for a missing, unknown or expired token', async () => {
    const token = await signUp()
    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })

    for (const res of [await refresh(), await refresh('khong-ton-tai'), await refresh(token)]) {
      expect(res.status).toBe(401)
      expect(res.body.code).toBe('UNAUTHENTICATED')
    }
  })

  it('FR-AUTH-04: a session ends 30 days after sign-in, however often it was refreshed', async () => {
    const token = await signUp()
    const monthAgo = new Date(Date.now() - 31 * 24 * 60 * 60_000)
    await prisma.refreshToken.updateMany({ data: { familyCreatedAt: monthAgo } })

    expect((await refresh(token)).body.code).toBe('UNAUTHENTICATED')
  })

  it('FR-AUTH-04: refuses a request carrying two refresh cookies', async () => {
    const token = await signUp()
    const planted = await signUp('ke-gian@example.com')

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', `stride_rt=${planted}; stride_rt=${token}`)

    expect(res.status).toBe(401)
  })

  it('FR-AUTH-04: rejects a missing or foreign Origin with 403 and keeps the token', async () => {
    const token = await signUp()

    for (const res of [await refresh(token, null), await refresh(token, 'https://evil.example')]) {
      expect(res.status).toBe(403)
      expect(res.body.code).toBe('FORBIDDEN')
    }
    expect(await activeTokens()).toBe(1)
  })
})

describe('POST /api/v1/auth/logout', () => {
  const logout = (token?: string) => {
    const req = request(app).post('/api/v1/auth/logout').set('Origin', origin)
    return token === undefined ? req : req.set('Cookie', `stride_rt=${token}`)
  }

  it('FR-AUTH-05: revokes the current token and clears the cookie', async () => {
    const token = await signUp()
    const otherDevice = await signUp('binh@example.com')

    const res = await logout(token)

    expect(res.status).toBe(204)
    expect(cookieValue(res)).toBe('')
    expect((await refresh(token)).body.code).toBe('TOKEN_REUSED')
    expect((await refresh(otherDevice)).status).toBe(200)
  })

  it('FR-AUTH-05: answers 204 without a cookie', async () => {
    expect((await logout()).status).toBe(204)
  })

  it('FR-AUTH-05: rejects a foreign Origin', async () => {
    const token = await signUp()

    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', 'https://evil.example')
      .set('Cookie', `stride_rt=${token}`)

    expect(res.status).toBe(403)
    expect(await activeTokens()).toBe(1)
  })
})
