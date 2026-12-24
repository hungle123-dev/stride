import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const password = 'Chay-bo-moi-sang-7'

async function signIn(email: string, userAgent: string, path = 'login') {
  const body = path === 'register' ? { email, password, fullName: 'An' } : { email, password }
  const response = await request(app)
    .post(`/api/v1/auth/${path}`)
    .set('User-Agent', userAgent)
    .send(body)
  return {
    bearer: `Bearer ${String(response.body.accessToken)}`,
    cookie: String(response.headers['set-cookie']),
  }
}
const list = (bearer: string) =>
  request(app).get('/api/v1/me/sessions').set('Authorization', bearer)
const remove = (bearer: string, id = '') =>
  request(app)
    .delete(`/api/v1/me/sessions${id && `/${id}`}`)
    .set('Authorization', bearer)
const refresh = (cookie: string) =>
  request(app)
    .post('/api/v1/auth/refresh')
    .set('Origin', 'http://localhost:5173')
    .set('Cookie', cookie)

async function twoDevices() {
  const phone = await signIn('an@example.com', 'phone', 'register')
  const laptop = await signIn('an@example.com', 'laptop')
  return { phone, laptop }
}

describe('/api/v1/me/sessions', () => {
  it('FR-AUTH-10: lists one entry per signed-in device and marks this one, also after a refresh', async () => {
    const { phone, laptop } = await twoDevices()
    await refresh(phone.cookie)

    const response = await list(laptop.bearer)

    expect(response.status).toBe(200)
    expect(
      response.body.data.map((s: { userAgent: string; current: boolean }) => [
        s.userAgent,
        s.current,
      ]),
    ).toEqual(expect.arrayContaining([['laptop', true]]))
    expect(response.body.data).toHaveLength(2)
  })

  it('FR-AUTH-10: signs one device out', async () => {
    const { phone, laptop } = await twoDevices()
    const sessions: { id: string; current: boolean }[] = (await list(laptop.bearer)).body.data
    const other = sessions.find((session) => !session.current)

    expect((await remove(laptop.bearer, other?.id)).status).toBe(204)

    expect((await refresh(phone.cookie)).status).toBe(401)
    expect((await refresh(laptop.cookie)).status).toBe(200)
  })

  it('FR-AUTH-10: signs every other device out and keeps this one', async () => {
    const { phone, laptop } = await twoDevices()

    expect((await remove(laptop.bearer)).status).toBe(204)

    expect((await refresh(phone.cookie)).status).toBe(401)
    expect((await refresh(laptop.cookie)).status).toBe(200)
  })

  it("FR-AUTH-10: cannot see or end another shopper's sessions", async () => {
    const an = await signIn('an@example.com', 'an', 'register')
    const binh = await signIn('binh@example.com', 'binh', 'register')
    const [victim] = (await list(an.bearer)).body.data

    expect((await remove(binh.bearer, victim.id)).status).toBe(204)

    expect((await list(binh.bearer)).body.data).toHaveLength(1)
    expect((await refresh(an.cookie)).status).toBe(200)
  })

  it('FR-AUTH-10: requires signing in', async () => {
    expect((await request(app).get('/api/v1/me/sessions')).status).toBe(401)
  })
})
