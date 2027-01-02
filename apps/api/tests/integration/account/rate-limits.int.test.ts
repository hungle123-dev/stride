import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { config } from '../../../src/config.ts'
import { hashPassword } from '../../../src/modules/account/infra/password.ts'
import { login } from '../../../src/modules/account/services/auth.service.ts'
import { requestPasswordReset } from '../../../src/modules/account/services/password-reset.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { createRateCounter } from '../../../src/shared/infra/rate-counter.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'
import { deliverMail } from '../../support/mail.ts'

const app = createApp()
const email = 'an@example.com'
const password = 'Chay-bo-moi-sang-7'
const NOW = new Date('2026-12-26T10:00:00Z')

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const attempt = (pw: string, host: number) =>
  login({
    input: { email, password: pw },
    client: { ip: `198.51.${Math.floor(host / 250)}.${host % 250}`, userAgent: null },
    now: NOW,
  })
    .then(() => 'OK')
    .catch((error: { code: string }) => error.code)

describe('rate limits', () => {
  it('NFR-15: two processes share one counter through Redis', async () => {
    const [first, second] = [
      createRateCounter(config.REDIS_URL),
      createRateCounter(config.REDIS_URL),
    ]

    await first.hit('shared', 60_000, NOW)
    expect(await second.hit('shared', 60_000, NOW)).toEqual({ hits: 2, windowStart: NOW })

    await first.close()
    await second.close()
  })

  it('NFR-05: gives a counted attempt back in Redis, keeping the window', async () => {
    const counter = createRateCounter(config.REDIS_URL)
    await counter.release('gone')
    await counter.hit('back', 60_000, NOW)
    await counter.release('back')
    await counter.release('back')

    expect(await counter.hit('back', 60_000, NOW)).toEqual({ hits: 1, windowStart: NOW })
    expect((await counter.hit('gone', 60_000, NOW)).hits).toBe(1)
    await counter.close()
  })

  it('NFR-05: sends one inbox at most ten reset emails a day, however slowly asked', async () => {
    await makeUser({ email })
    const ask = (round: number) =>
      requestPasswordReset(email, new Date(NOW.getTime() + round * 20 * 60_000))

    for (let round = 0; round < 12; round++) await ask(round)

    expect(await prisma.emailToken.count({ where: { purpose: 'RESET_PASSWORD' } })).toBe(10)
  })

  it('NFR-05: caps attempts on one email across addresses, until the password is reset', async () => {
    await makeUser({ email, passwordHash: await hashPassword(password) })
    const counter = createRateCounter(config.REDIS_URL)
    for (let i = 0; i < 100; i += 1) await counter.hit(`login-email:${email}`, 3_600_000, NOW)
    await counter.close()

    expect(await attempt(password, 1)).toBe('TOO_MANY_REQUESTS')

    await request(app).post('/api/v1/auth/forgot-password').send({ email })
    const [mail] = await deliverMail()
    const token = /#([\w-]{43})/.exec(mail?.text ?? '')?.[1]
    await request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: password })

    expect(await attempt(password, 1)).toBe('OK')
  })

  it('NFR-05: caps one address at 100 sign-ins in 15 minutes, successful ones included', async () => {
    await makeUser({ email, passwordHash: await hashPassword(password) })
    const counter = createRateCounter(config.REDIS_URL)
    for (let i = 0; i < 99; i += 1) await counter.hit('login-ip:198.51.0.1', 900_000, NOW)
    await counter.close()

    expect(await attempt(password, 1)).toBe('OK')
    expect(await attempt(password, 1)).toBe('TOO_MANY_REQUESTS')
    expect(await attempt(password, 2)).toBe('OK')
  })

  it('NFR-05: resetting the password also unblocks the address that was locked out', async () => {
    await makeUser({ email, passwordHash: await hashPassword(password) })
    const signIn = (pw: string) =>
      request(app).post('/api/v1/auth/login').send({ email, password: pw })
    for (let i = 0; i < 5; i += 1) await signIn('sai-mat-khau-1')
    expect((await signIn(password)).status).toBe(429)

    await request(app).post('/api/v1/auth/forgot-password').send({ email })
    const [mail] = await deliverMail()
    const token = /#([\w-]{43})/.exec(mail?.text ?? '')?.[1]
    await request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: password })

    expect((await signIn(password)).status).toBe(200)
  })

  it('NFR-05: allows 20 registrations an hour from one address', async () => {
    const register = (i: number) =>
      request(app)
        .post('/api/v1/auth/register')
        .send({ email: `khach${i}@example.com`, password, fullName: 'Khách' })
    for (let i = 0; i < 20; i += 1) expect((await register(i)).status).toBe(201)

    expect((await register(20)).status).toBe(429)
  })
})
