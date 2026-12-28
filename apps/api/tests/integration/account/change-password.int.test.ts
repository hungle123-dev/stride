import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'

const app = createApp()
const ORIGIN = 'http://localhost:5173'
const account = { email: 'an@example.com', password: 'mat-khau-cu-2026', fullName: 'An' }
const newPassword = 'mat-khau-moi-2026'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const cookieOf = (response: request.Response) => String(response.headers['set-cookie'])
const login = (password: string) =>
  request(app).post('/api/v1/auth/login').send({ email: account.email, password })
const refresh = (cookie: string) =>
  request(app).post('/api/v1/auth/refresh').set('Origin', ORIGIN).set('Cookie', cookie)
const change = (token: string, body: object) =>
  request(app).post('/api/v1/me/password').set('Authorization', `Bearer ${token}`).send(body)

async function register() {
  const response = await request(app).post('/api/v1/auth/register').send(account)
  return { token: String(response.body.accessToken), cookie: cookieOf(response) }
}

describe('POST /api/v1/me/password', () => {
  it('FR-AUTH-09: changes the password, keeps this device and signs the others out', async () => {
    const here = await register()
    const elsewhere = cookieOf(await login(account.password))

    const response = await change(here.token, { currentPassword: account.password, newPassword })

    expect(response.status).toBe(200)
    expect((await refresh(cookieOf(response))).status).toBe(200)
    expect((await refresh(here.cookie)).status).toBe(401)
    expect((await refresh(elsewhere)).status).toBe(401)
    expect((await login(account.password)).status).toBe(401)
    expect((await login(newPassword)).status).toBe(200)
  })

  it('FR-AUTH-09: a reset link sent before the change stops working', async () => {
    const here = await register()
    await request(app).post('/api/v1/auth/forgot-password').send({ email: account.email })

    await change(here.token, { currentPassword: account.password, newPassword })

    const open = await prisma.emailToken.count({
      where: { purpose: 'RESET_PASSWORD', usedAt: null },
    })
    expect(open).toBe(0)
  })

  it('FR-AUTH-09: a wrong current password changes nothing and points at that field', async () => {
    const { token } = await register()

    const response = await change(token, { currentPassword: 'sai-roi-2026', newPassword })

    expect(response.status).toBe(400)
    expect(response.body.errors).toEqual([
      { path: 'currentPassword', message: 'Mật khẩu hiện tại không đúng' },
    ])
    expect((await login(account.password)).status).toBe(200)
  })

  it('FR-AUTH-09: blocks guessing after 5 tries', async () => {
    const { token } = await register()
    for (let i = 0; i < 5; i++) await change(token, { currentPassword: 'sai', newPassword })

    const response = await change(token, { currentPassword: account.password, newPassword })

    expect(response.status).toBe(429)
  })

  it.each([
    ['a short new password', { currentPassword: account.password, newPassword: 'ngan' }],
    ['a common new password', { currentPassword: account.password, newPassword: 'password1' }],
  ])('FR-AUTH-09: rejects %s', async (_name, body) => {
    const { token } = await register()

    expect((await change(token, body)).status).toBe(400)
  })

  it('FR-AUTH-09: requires signing in', async () => {
    const body = { currentPassword: account.password, newPassword }

    expect((await request(app).post('/api/v1/me/password').send(body)).status).toBe(401)
  })
})
