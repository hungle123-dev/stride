import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import {
  deliverPasswordResets,
  type PasswordResetMail,
} from '../../../src/modules/account/services/password-reset.service.ts'
import { purgeAuthData } from '../../../src/modules/account/services/purge.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'

const app = createApp()
const account = { email: 'an@example.com', password: 'Chay-bo-moi-sang-7', fullName: 'An' }
const newPassword = 'mat-khau-moi-2026'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const forgot = (email: string) => request(app).post('/api/v1/auth/forgot-password').send({ email })
const reset = (token: string, password = newPassword) =>
  request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: password })
const login = (password: string) =>
  request(app).post('/api/v1/auth/login').send({ email: account.email, password })
const register = () => request(app).post('/api/v1/auth/register').send(account)

async function deliver(now = new Date()) {
  const mails: PasswordResetMail[] = []
  await deliverPasswordResets(now, async (mail) => {
    mails.push(mail)
  })
  return mails
}
const tokenIn = (mail: PasswordResetMail | undefined) => mail?.link.split('#')[1] ?? ''

async function requestLink() {
  await forgot(account.email)
  return tokenIn((await deliver())[0])
}

describe('forgotten password', () => {
  it('FR-AUTH-11: answers the same for a known and an unknown email, and mails only the known one', async () => {
    await register()

    expect((await forgot(account.email)).status).toBe(202)
    expect((await forgot('ai-do@example.com')).status).toBe(202)

    const mails = await deliver()
    expect(mails.map((mail) => mail.to)).toEqual([account.email])
    expect(mails[0]?.link).toMatch(/^http:\/\/localhost:5173\/dat-lai-mat-khau#[\w-]{43}$/)
    expect(await deliver()).toEqual([])
    const stored = await prisma.passwordReset.findFirstOrThrow()
    expect(stored.tokenHash).not.toContain(tokenIn(mails[0]))
  })

  it('FR-AUTH-11: sets the new password once and signs every device out', async () => {
    const cookie = String((await register()).headers['set-cookie'])
    const token = await requestLink()

    expect((await reset(token)).status).toBe(204)

    expect((await login(newPassword)).status).toBe(200)
    expect((await login(account.password)).status).toBe(401)
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookie)
    expect(refreshed.status).toBe(401)
    expect((await reset(token, 'lan-thu-hai-2026')).body.errors).toEqual([
      { path: 'token', message: 'Link đã hết hạn hoặc đã được dùng' },
    ])
  })

  it('FR-AUTH-11: using one link also kills the older ones', async () => {
    await register()
    const older = await requestLink()
    const newer = await requestLink()

    await reset(newer)

    expect((await reset(older)).status).toBe(400)
  })

  it('FR-AUTH-11: rejects an expired link', async () => {
    await register()
    const token = await requestLink()
    await prisma.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })

    expect((await reset(token)).status).toBe(400)
  })

  it('FR-AUTH-11: keeps the request when sending fails, so the next run tries again', async () => {
    await register()
    await forgot(account.email)

    await expect(
      deliverPasswordResets(new Date(), () => Promise.reject(new Error('smtp down'))),
    ).rejects.toThrow()

    expect(await deliver()).toHaveLength(1)
  })

  it('FR-AUTH-11: sends one email when two workers run at once', async () => {
    await register()
    await forgot(account.email)

    const [first, second] = await Promise.all([deliver(), deliver()])

    expect([...first, ...second]).toHaveLength(1)
  })

  it('FR-AUTH-11: stops the sixth request for one email within 15 minutes', async () => {
    for (let i = 0; i < 5; i++) await forgot('ai-do@example.com')

    expect((await forgot('ai-do@example.com')).status).toBe(429)
  })

  it('INF-34: purges requests once their link has expired', async () => {
    await register()
    await forgot(account.email)

    await purgeAuthData(new Date(Date.now() + 31 * 60_000))

    expect(await prisma.passwordReset.count()).toBe(0)
  })
})
