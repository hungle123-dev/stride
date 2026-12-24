import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { hashPassword } from '../../../src/modules/account/infra/password.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { verifyAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()
const password = 'Chay-bo-moi-sang-7'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const login = (data: Record<string, unknown>) => request(app).post('/api/v1/auth/login').send(data)

describe('POST /api/v1/auth/login', () => {
  it('FR-AUTH-02: returns an access token and a 7-day refresh cookie', async () => {
    const user = await makeUser({
      email: 'an@example.com',
      passwordHash: await hashPassword(password),
    })

    const res = await login({ email: 'AN@example.com', password })

    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ id: user.id, role: 'CUSTOMER' })
    expect(await verifyAccessToken(res.body.accessToken, new Date())).toMatchObject({
      userId: user.id,
    })
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0] ?? ''
    expect(cookie).toMatch(/^stride_rt=[\w-]{43};.*HttpOnly; Secure; SameSite=Strict/)
    const expires = new Date(/Expires=([^;]+)/.exec(cookie)?.[1] ?? '').getTime()
    expect(expires - Date.now()).toBeGreaterThan(7 * 86_400_000 - 60_000)
    const [row] = await prisma.refreshToken.findMany()
    expect(row?.userId).toBe(user.id)
  })

  it('FR-AUTH-02: each login starts its own token family', async () => {
    await makeUser({ email: 'an@example.com', passwordHash: await hashPassword(password) })

    await login({ email: 'an@example.com', password })
    await login({ email: 'an@example.com', password })

    const families = await prisma.refreshToken.findMany({ select: { familyId: true } })
    expect(new Set(families.map((f) => f.familyId)).size).toBe(2)
  })

  it('FR-AUTH-03: a wrong password and an unknown email get the same answer', async () => {
    await makeUser({ email: 'an@example.com', passwordHash: await hashPassword(password) })

    const wrongPassword = await login({ email: 'an@example.com', password: 'sai-mat-khau-1' })
    const unknownEmail = await login({ email: 'khong-co@example.com', password })

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401)
      expect(res.headers['set-cookie']).toBeUndefined()
    }
    expect(wrongPassword.body).toEqual({
      ...unknownEmail.body,
      requestId: wrongPassword.body.requestId,
    })
    expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS')
    expect(await prisma.refreshToken.count()).toBe(0)
  })

  it('FR-AUTH-03: an unknown email still pays for one password hash', async () => {
    await makeUser({ email: 'an@example.com', passwordHash: await hashPassword(password) })
    await login({ email: 'khong-co@example.com', password }) // tạo chuỗi băm giả trước khi đo
    const time = async (email: string) => {
      const start = performance.now()
      await login({ email, password: 'sai-mat-khau-1' })
      return performance.now() - start
    }

    const known = await time('an@example.com')
    const unknown = await time('khong-co@example.com')

    // argon2 mất hàng chục ms; không băm thì email lạ trả lời nhanh hơn nhiều lần
    expect(unknown).toBeGreaterThan(known / 3)
  })

  it('FR-AUTH-02: rejects unexpected fields and an oversized password before hashing', async () => {
    expect((await login({ email: 'an@example.com', password, role: 'ADMIN' })).status).toBe(400)
    expect((await login({ email: 'an@example.com', password: 'a'.repeat(73) })).status).toBe(400)
  })
})
