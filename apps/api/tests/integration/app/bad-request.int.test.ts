import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'

const app = createApp()
afterAll(async () => {
  await prisma.$disconnect()
})

const loginRaw = (headers: Record<string, string>, body: string) =>
  request(app).post('/api/v1/auth/login').set(headers).send(body)
const json = { 'Content-Type': 'application/json' }

describe('malformed requests', () => {
  it.each([
    ['an unsupported charset', { 'Content-Type': 'application/json; charset=latin1' }, '{}'],
    ['an unknown encoding', { ...json, 'Content-Encoding': 'br2' }, '{}'],
    ['a broken gzip body', { ...json, 'Content-Encoding': 'gzip' }, 'not gzip'],
  ])('NFR-06: %s answers 400, not 500', async (_name, headers, body) => {
    const response = await loginRaw(headers, body)

    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('NFR-06: a URL that cannot be decoded answers 400, not 500', async () => {
    const response = await request(app).get('/api/v1/products/%E0%A4%A')

    expect(response.status).toBe(400)
  })

  it('NFR-06: a NUL character in a query or body answers 400', async () => {
    const search = await request(app).get('/api/v1/products?q=a%00b')
    const register = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'nul@example.com', password: 'Chay-bo-moi-sang-7', fullName: 'A\u0000B' })

    expect([search.status, register.status]).toEqual([400, 400])
  })
})
