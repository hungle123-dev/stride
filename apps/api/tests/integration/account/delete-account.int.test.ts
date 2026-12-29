import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder } from '../../support/factories.ts'

const app = createApp()
const email = 'an@example.com'
const password = 'Chay-bo-moi-sang-7'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signUp() {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, password, fullName: 'Nguyễn An' })
  const auth = `Bearer ${res.body.accessToken as string}`
  const remove = (currentPassword = password) =>
    request(app).post('/api/v1/me/deletion').set('Authorization', auth).send({ currentPassword })
  return { id: res.body.user.id as string, remove }
}

describe('POST /api/v1/me/deletion', () => {
  it('FR-AUTH-15: anonymizes the account, keeps the order and frees the email', async () => {
    const { id, remove } = await signUp()
    await makeOrder({ userId: id, status: 'DELIVERED' })

    expect((await remove()).status).toBe(204)

    expect(await prisma.user.count({ where: { email } })).toBe(0)
    expect(await prisma.refreshToken.count()).toBe(0)
    expect(await prisma.emailToken.count()).toBe(0)
    expect(await prisma.order.count({ where: { userId: id } })).toBe(1)
    const login = await request(app).post('/api/v1/auth/login').send({ email, password })
    expect(login.body.code).toBe('INVALID_CREDENTIALS')
    await signUp()
    expect(await prisma.user.count({ where: { email } })).toBe(1)
  })

  it('FR-AUTH-15: refuses a wrong password, an order in progress and staff accounts', async () => {
    const { id, remove } = await signUp()
    expect((await remove('sai-mat-khau-1')).status).toBe(400)

    const order = await makeOrder({ userId: id, status: 'PENDING' })
    expect((await remove()).body.code).toBe('ACCOUNT_IN_USE')

    await prisma.order.update({ where: { id: order.id }, data: { status: 'DELIVERED' } })
    await prisma.user.update({ where: { id }, data: { role: 'SALES' } })
    expect((await remove()).status).toBe(403)
    expect(await prisma.user.count({ where: { email } })).toBe(1)
  })
})
