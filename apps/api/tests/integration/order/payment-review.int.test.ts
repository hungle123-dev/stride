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

async function staff(role: 'ADMIN' | 'SALES' | 'WAREHOUSE' = 'ADMIN') {
  const user = await makeUser({ role })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}`
  return {
    get: (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth),
    review: (code: string, paymentId: string, body: object) =>
      request(app)
        .post(`/api/v1/admin/orders/${code}/payments/${paymentId}/review`)
        .set('Authorization', auth)
        .send(body),
  }
}

async function suspected(status: 'PENDING' | 'CANCELLED' = 'PENDING') {
  const order = await makeOrder({
    paymentMethod: 'ONLINE',
    status,
    ...(status === 'CANCELLED' && { cancelledAt: new Date() }),
  })
  const payment = await makePayment({
    orderId: order.id,
    status: status === 'PENDING' ? 'PENDING' : 'EXPIRED',
    suspectAt: new Date(),
  })
  return { order, payment }
}

const CHARGED = { charged: true, transactionNo: '14700009' }

describe('orders with a suspected charge', () => {
  it('FR-PAY-09: lists them, cancelled ones too, and counts them on the dashboard', async () => {
    const admin = await staff()
    const open = await suspected()
    const cancelled = await suspected('CANCELLED')
    await makeOrder({ paymentMethod: 'ONLINE' })

    const list = await admin.get('/admin/orders?underReview=true')

    const rows = list.body.data as { code: string; suspectedCharge: boolean }[]
    expect(rows.map((row) => row.code).toSorted()).toEqual(
      [open.order.code, cancelled.order.code].toSorted(),
    )
    expect(rows.every((row) => row.suspectedCharge)).toBe(true)
    expect((await admin.get('/admin/dashboard?days=7')).body.queue.underReview).toBe(2)
    const detail = (await admin.get(`/admin/orders/${open.order.code}`)).body
    expect(detail.suspectPayments).toEqual([
      expect.objectContaining({ id: open.payment.id, amount: open.payment.amount }),
    ])
    expect(detail.payments).toEqual([])
  })
})

describe('POST /api/v1/admin/orders/{code}/payments/{paymentId}/review', () => {
  it('FR-PAY-09: a confirmed charge pays the order and is audited', async () => {
    const admin = await staff()
    const { order, payment } = await suspected()

    const res = await admin.review(order.code, payment.id, CHARGED)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ paymentStatus: 'PAID', suspectedCharge: false })
    expect(res.body.payments[0].gatewayTransactionNo).toBe('14700009')
    const [log] = await prisma.auditLog.findMany({ where: { action: 'order.payment_review' } })
    expect(log).toMatchObject({
      targetLabel: order.code,
      after: { paymentId: payment.id, outcome: 'SUCCEEDED', transactionNo: '14700009' },
    })
  })

  it('FR-PAY-09, BR-17: money confirmed on a cancelled order goes to the refund queue', async () => {
    const admin = await staff()
    const { order, payment } = await suspected('CANCELLED')

    const res = await admin.review(order.code, payment.id, CHARGED)

    expect(res.body).toMatchObject({ status: 'CANCELLED', needsRefund: true })
  })

  it('FR-PAY-09: not charged closes the payment and leaves the order unpaid', async () => {
    const admin = await staff()
    const { order, payment } = await suspected()

    const res = await admin.review(order.code, payment.id, { charged: false })

    expect(res.body).toMatchObject({ paymentStatus: 'UNPAID', suspectedCharge: false })
    const saved = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(saved.status).toBe('FAILED')
  })

  it('FR-PAY-09: two people answering at once, only one wins', async () => {
    const admin = await staff()
    const { order, payment } = await suspected()

    const results = await Promise.all([
      admin.review(order.code, payment.id, CHARGED),
      admin.review(order.code, payment.id, { charged: false }),
    ])

    expect(results.map((res) => res.status).toSorted()).toEqual([200, 409])
    expect(await prisma.auditLog.count({ where: { action: 'order.payment_review' } })).toBe(1)
  })

  it('BR-15: a payment nobody suspects cannot be marked paid by hand', async () => {
    const admin = await staff()
    const order = await makeOrder({ paymentMethod: 'ONLINE' })
    const payment = await makePayment({ orderId: order.id })
    const other = await suspected()

    expect((await admin.review(order.code, payment.id, CHARGED)).body.code).toBe(
      'INVALID_TRANSITION',
    )
    expect((await admin.review(order.code, other.payment.id, CHARGED)).status).toBe(404)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe(
      'UNPAID',
    )
  })

  it('FR-PAY-09: needs the transaction number and the refund permission', async () => {
    const { order, payment } = await suspected()
    const admin = await staff()
    const warehouse = await staff('WAREHOUSE')

    expect((await admin.review(order.code, payment.id, { charged: true })).status).toBe(400)
    expect((await warehouse.review(order.code, payment.id, CHARGED)).status).toBe(403)
  })
})
