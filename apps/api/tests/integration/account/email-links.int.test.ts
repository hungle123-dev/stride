import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import {
  deliverEmailLinks,
  type EmailLink,
} from '../../../src/modules/account/services/email-link.service.ts'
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

/** Chạy worker một lượt, giữ lại thư của loại cần xem. */
async function deliver(purpose: EmailLink['purpose'] = 'RESET_PASSWORD') {
  const mails: EmailLink[] = []
  await deliverEmailLinks(new Date(), async (mail) => {
    if (mail.purpose === purpose) mails.push(mail)
  })
  return mails
}
const tokenIn = (mail: EmailLink | undefined) => mail?.link.split('#')[1] ?? ''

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
    const stored = await prisma.emailToken.findFirstOrThrow({
      where: { purpose: 'RESET_PASSWORD' },
    })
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
    await prisma.emailToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })

    expect((await reset(token)).status).toBe(400)
  })

  it('FR-AUTH-11: keeps the request when sending fails, so the next run tries again', async () => {
    await register()
    await forgot(account.email)

    await expect(
      deliverEmailLinks(new Date(), () => Promise.reject(new Error('smtp down'))),
    ).rejects.toThrow()

    expect(await deliver()).toHaveLength(1)
  })

  it('FR-AUTH-11: sends one email when two workers run at once', async () => {
    await register()
    await forgot(account.email)

    const [first, second] = await Promise.all([deliver(), deliver()])

    expect([...first, ...second]).toHaveLength(1)
  })

  it('FR-AUTH-11: past five requests in 15 minutes answers 202 and records nothing more', async () => {
    await register()
    for (let i = 0; i < 5; i++) await forgot(account.email)

    expect((await forgot(account.email)).status).toBe(202)
    expect(await prisma.emailToken.count({ where: { purpose: 'RESET_PASSWORD' } })).toBe(5)
  })

  it('INF-34: purges requests once their link has expired', async () => {
    await register()
    await forgot(account.email)

    await purgeAuthData(new Date(Date.now() + 31 * 60_000))

    expect(await prisma.emailToken.count({ where: { purpose: 'RESET_PASSWORD' } })).toBe(0)
  })
})

describe('email verification', () => {
  const verify = (token: string) => request(app).post('/api/v1/auth/verify-email').send({ token })
  const registerSignedIn = async () => `Bearer ${String((await register()).body.accessToken)}`
  const resend = (auth: string) =>
    request(app).post('/api/v1/me/email-verification').set('Authorization', auth)
  const me = async (auth: string) =>
    (await request(app).get('/api/v1/me').set('Authorization', auth)).body

  it('FR-AUTH-12: mails a link on registration that verifies the address once', async () => {
    const auth = await registerSignedIn()
    expect(await me(auth)).toMatchObject({ emailVerified: false })

    const mails = await deliver('VERIFY_EMAIL')
    expect(mails[0]?.link).toMatch(/^http:\/\/localhost:5173\/xac-minh-email#[\w-]{43}$/)
    expect((await verify(tokenIn(mails[0]))).status).toBe(204)

    expect(await me(auth)).toMatchObject({ emailVerified: true })
    // Bấm lại, hay trình quét thư mở trước: email đã xác minh thì không báo lỗi
    expect((await verify(tokenIn(mails[0]))).status).toBe(204)
    expect((await verify('a'.repeat(43))).status).toBe(400)
    await resend(auth)
    expect(await deliver('VERIFY_EMAIL')).toEqual([])
  })

  it('FR-AUTH-12: sends the link again on request, at most five times in 15 minutes', async () => {
    const auth = await registerSignedIn()
    await deliver('VERIFY_EMAIL')

    expect((await resend(auth)).status).toBe(202)
    expect(await deliver('VERIFY_EMAIL')).toHaveLength(1)

    for (let i = 0; i < 4; i++) await resend(auth)
    expect((await resend(auth)).status).toBe(429)
  })

  it('FR-AUTH-12: a verification link cannot reset the password', async () => {
    await register()
    const token = tokenIn((await deliver('VERIFY_EMAIL'))[0])

    expect((await reset(token)).status).toBe(400)
  })

  it('FR-AUTH-12: resetting the password through email also verifies it', async () => {
    const auth = await registerSignedIn()

    await reset(await requestLink())

    expect(await me(auth)).toMatchObject({ emailVerified: true })
  })
})
