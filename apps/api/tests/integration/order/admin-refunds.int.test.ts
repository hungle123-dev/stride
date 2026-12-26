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

async function admin() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  return {
    user,
    get: (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth),
    refund: (code: string, paymentId: string) =>
      request(app)
        .post(`/api/v1/admin/orders/${code}/payments/${paymentId}/refund`)
        .set('Authorization', auth),
  }
}

/** Đơn online đã trả, kèm `charges` giao dịch thành công. */
async function paidOrder(status: 'CANCELLED' | 'CONFIRMED', charges = 1) {
  const order = await makeOrder({
    paymentMethod: 'ONLINE',
    paymentStatus: 'PAID',
    status,
    ...(status === 'CANCELLED' && { cancelledAt: new Date() }),
  })
  const payments = []
  for (let n = 0; n < charges; n++) {
    const createdAt = new Date(Date.UTC(2026, 11, 24, 8, n))
    payments.push(await makePayment({ orderId: order.id, status: 'SUCCEEDED', createdAt }))
  }
  return { order, payments }
}

const queue = async (get: Awaited<ReturnType<typeof admin>>['get']) => {
  const res = await get('/admin/orders?needsRefund=true')
  return res.body.data.map((row: { code: string }) => row.code).toSorted()
}

describe('POST /api/v1/admin/orders/{code}/payments/{paymentId}/refund', () => {
  it('BR-27: records who refunded and takes the order out of the refund queue', async () => {
    const staff = await admin()
    const { order, payments } = await paidOrder('CANCELLED')
    const id = payments[0]?.id ?? ''
    const token = await signAccessToken({ userId: order.userId, role: 'CUSTOMER' }, new Date())
    const detail = () =>
      request(app)
        .get('/api/v1/orders/' + order.code)
        .set('Authorization', 'Bearer ' + token)
    const before = await detail()
    expect(before.body.refundStatus).toBe('PENDING')
    expect(before.body).not.toHaveProperty('payments')
    expect(await queue(staff.get)).toEqual([order.code])

    const res = await staff.refund(order.code, id)
    expect((await detail()).body.refundStatus).toBe('RECORDED')

    expect(res.status).toBe(200)
    expect(res.body.needsRefund).toBe(false)
    expect(res.body.refundStatus).toBe('RECORDED')
    expect(res.body.payments).toEqual([
      expect.objectContaining({ id, needsRefund: false, refundedAt: expect.any(String) }),
    ])
    const saved = await prisma.payment.findUniqueOrThrow({ where: { id } })
    expect(saved.refundedById).toBe(staff.user.id)
    // FR-NTF-02: khách được báo, cùng transaction với việc ghi nhận
    const events = await prisma.outboxEvent.findMany({ where: { type: 'PAYMENT_REFUNDED' } })
    expect(events.map((e) => e.payload)).toEqual([{ amount: payments[0]?.amount }])
    expect(await queue(staff.get)).toEqual([])
  })

  it('BR-27: queues a live order charged twice, until one of the charges is refunded', async () => {
    const staff = await admin()
    const { order, payments } = await paidOrder('CONFIRMED', 2)
    await paidOrder('CONFIRMED')
    expect(await queue(staff.get)).toEqual([order.code])

    const res = await staff.refund(order.code, payments[1]?.id ?? '')

    expect(res.body.needsRefund).toBe(false)
    expect(res.body.refundStatus).toBe('RECORDED')
    expect(await queue(staff.get)).toEqual([])
    const again = await staff.refund(order.code, payments[0]?.id ?? '')
    expect([again.status, again.body.code]).toEqual([409, 'REFUND_NOT_ALLOWED'])
  })

  it('BR-27: two clicks at once record one refund', async () => {
    const staff = await admin()
    const { order, payments } = await paidOrder('CANCELLED')
    const id = payments[0]?.id ?? ''
    const results = await Promise.all([staff.refund(order.code, id), staff.refund(order.code, id)])

    expect(results.map((res) => res.status).toSorted()).toEqual([200, 409])
  })

  it('BR-27: 404 for a payment of another order or one that never took money', async () => {
    const staff = await admin()
    const mine = await paidOrder('CANCELLED')
    const other = await paidOrder('CANCELLED')
    const failed = await makePayment({ orderId: mine.order.id, status: 'FAILED' })

    expect((await staff.refund(mine.order.code, other.payments[0]?.id ?? '')).status).toBe(404)
    expect((await staff.refund(mine.order.code, failed.id)).status).toBe(404)
  })
})
