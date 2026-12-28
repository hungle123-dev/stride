import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makePayment, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function customer() {
  const user = await makeUser()
  return {
    user,
    auth: `Bearer ${await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())}`,
  }
}

const retry = (code: string, auth: string) =>
  request(app).post(`/api/v1/orders/${code}/payments`).set('Authorization', auth)

describe('POST /api/v1/orders/{code}/payments', () => {
  it('FR-PAY-05: expires the pending payment and returns a paymentUrl for a new one', async () => {
    const { user, auth } = await customer()
    const order = await makeOrder({ userId: user.id, paymentMethod: 'ONLINE' })
    const old = await makePayment({ orderId: order.id })

    const res = await retry(order.code, auth)

    expect(res.status).toBe(201)
    const payments = await prisma.payment.findMany({ where: { orderId: order.id } })
    const fresh = payments.find((payment) => payment.id !== old.id)
    expect(payments.map((payment) => payment.status).toSorted()).toEqual(['EXPIRED', 'PENDING'])
    expect(fresh).toMatchObject({ status: 'PENDING', amount: order.total })
    const url = new URL(res.body.paymentUrl)
    expect(url.searchParams.get('vnp_TxnRef')).toBe(fresh?.id.replaceAll('-', ''))
    expect(res.body).toMatchObject({ code: order.code, paymentStatus: 'UNPAID' })
  })

  it('FR-PAY-05: works after a failed payment, when nothing is pending', async () => {
    const { user, auth } = await customer()
    const order = await makeOrder({ userId: user.id, paymentMethod: 'ONLINE' })
    await makePayment({ orderId: order.id, status: 'FAILED' })

    expect((await retry(order.code, auth)).status).toBe(201)
  })

  it.each([
    ['paid', { paymentMethod: 'ONLINE', paymentStatus: 'PAID' }],
    ['cancelled', { paymentMethod: 'ONLINE', status: 'CANCELLED', cancelledAt: new Date() }],
    ['cash on delivery', { paymentMethod: 'COD' }],
    ['overdue (BR-14)', { paymentMethod: 'ONLINE', createdAt: new Date(Date.now() - 16 * 60_000) }],
  ] as const)('FR-PAY-05: a %s order is PAYMENT_NOT_ALLOWED', async (_, data) => {
    const { user, auth } = await customer()
    const order = await makeOrder({ userId: user.id, ...data })

    const res = await retry(order.code, auth)

    expect([res.status, res.body.code]).toEqual([409, 'PAYMENT_NOT_ALLOWED'])
    expect(await prisma.payment.count()).toBe(0)
  })

  it('FR-PAY-05: another customer’s order is 404, no token is 401', async () => {
    const order = await makeOrder({ paymentMethod: 'ONLINE' })
    const { auth } = await customer()

    expect((await retry(order.code, auth)).status).toBe(404)
    expect((await request(app).post(`/api/v1/orders/${order.code}/payments`)).status).toBe(401)
  })

  it('FR-PAY-05: retries at once leave exactly one pending payment, without a 500', async () => {
    for (let round = 0; round < 10; round++) {
      // Khách mới mỗi vòng, để không chạm giới hạn thanh toán lại
      const { user, auth } = await customer()
      const order = await makeOrder({ userId: user.id, paymentMethod: 'ONLINE' })
      await makePayment({ orderId: order.id, status: 'FAILED' })

      const replies = await Promise.all(Array.from({ length: 5 }, () => retry(order.code, auth)))

      // Lỗi thì in cả body để thấy mã lỗi (deadlock từng làm một số yêu cầu thành 500)
      expect(replies.map((reply) => (reply.status === 201 ? 201 : reply.body))).toEqual(
        Array<number>(5).fill(201),
      )
      expect(await prisma.payment.count({ where: { orderId: order.id, status: 'PENDING' } })).toBe(
        1,
      )
    }
  })

  it('FR-PAY-05: the sixth retry within 15 minutes is 429 and opens no payment', async () => {
    const { user, auth } = await customer()
    const order = await makeOrder({ userId: user.id, paymentMethod: 'ONLINE' })
    for (let time = 1; time <= 5; time++) expect((await retry(order.code, auth)).status).toBe(201)

    expect((await retry(order.code, auth)).status).toBe(429)

    expect(await prisma.payment.count({ where: { orderId: order.id } })).toBe(5)
  })
})
