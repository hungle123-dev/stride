import { createHmac } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { expireOverdueOrders } from '../../../src/modules/order/services/payment-expiry.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makePayment } from '../../support/factories.ts'

const app = createApp()
const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
const NOW = new Date()
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

/** Đơn online kèm một giao dịch đang chờ, đặt `minutes` phút trước `NOW`. */
async function onlineOrder(minutes: number, data: Parameters<typeof makeOrder>[0] = {}) {
  const order = await makeOrder({
    paymentMethod: 'ONLINE',
    createdAt: minutesAgo(minutes),
    ...data,
  })
  const payment = await makePayment({ orderId: order.id })
  return { order, payment }
}

async function snapshot(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      history: { orderBy: { createdAt: 'asc' } },
      payments: true,
      items: { include: { sku: true } },
    },
  })
  return {
    status: order.status,
    paid: order.paymentStatus,
    payments: order.payments.map((payment) => payment.status),
    stock: order.items[0]?.sku.stock,
    history: order.history.map((row) => [row.toStatus, row.changedByUserId, row.reason]),
  }
}

describe('expireOverdueOrders', () => {
  it('FR-PAY-07: cancels an unpaid online order past PAYMENT_TTL, returns stock, expires its payment', async () => {
    const { order } = await onlineOrder(16)
    const stock = (await snapshot(order.id)).stock ?? 0

    expect(await expireOverdueOrders(NOW)).toBe(1)

    expect(await snapshot(order.id)).toEqual({
      status: 'CANCELLED',
      paid: 'UNPAID',
      payments: ['EXPIRED'],
      stock: stock + 1,
      history: [
        ['PENDING', order.userId, null],
        ['CANCELLED', null, 'Quá hạn thanh toán'],
      ],
    })
    const events = await prisma.outboxEvent.findMany({ select: { type: true, payload: true } })
    expect(events).toEqual([
      {
        type: 'ORDER_STATUS_CHANGED',
        payload: { from: 'PENDING', to: 'CANCELLED', reason: 'Quá hạn thanh toán' },
      },
    ])
  })

  it('BR-14: leaves orders still in time, paid, cash on delivery or already confirmed', async () => {
    const orders = [
      (await onlineOrder(14)).order,
      (await onlineOrder(16, { paymentStatus: 'PAID' })).order,
      (await onlineOrder(16, { status: 'CONFIRMED', paymentStatus: 'PAID' })).order,
      await makeOrder({ paymentMethod: 'COD', createdAt: minutesAgo(60) }),
    ]

    expect(await expireOverdueOrders(NOW)).toBe(0)

    const statuses = await prisma.order.findMany({ where: { id: { in: orders.map((o) => o.id) } } })
    expect(statuses.map((order) => order.status).toSorted()).toEqual([
      'CONFIRMED',
      'PENDING',
      'PENDING',
      'PENDING',
    ])
  })

  it('FR-PAY-07: two workers running at once cancel the order once and return stock once', async () => {
    const { order } = await onlineOrder(16)
    const stock = (await snapshot(order.id)).stock ?? 0

    const counts = await Promise.all([expireOverdueOrders(NOW), expireOverdueOrders(NOW)])

    expect(counts.toSorted()).toEqual([0, 1])
    const after = await snapshot(order.id)
    expect([after.stock, after.history.length]).toEqual([stock + 1, 2])
  })

  it('BR-17: an IPN racing the job never leaves money recorded on an unpaid or half-cancelled order', async () => {
    for (let round = 0; round < 10; round++) {
      const { order, payment } = await onlineOrder(16)
      const stock = (await snapshot(order.id)).stock ?? 0

      await Promise.all([expireOverdueOrders(NOW), sendSuccessIpn(payment)])

      const after = await snapshot(order.id)
      // Tiền luôn được ghi nhận (thành công là cuối, BR-17); đơn huỷ thì trả kho đúng một lần
      expect([after.paid, after.payments]).toEqual(['PAID', ['SUCCEEDED']])
      expect(after.stock).toBe(after.status === 'CANCELLED' ? stock + 1 : stock)
    }
  })
})

function sendSuccessIpn(payment: { id: string; amount: number }) {
  const params = {
    vnp_Amount: String(payment.amount * 100),
    vnp_ResponseCode: '00',
    vnp_TransactionStatus: '00',
    vnp_TxnRef: payment.id.replaceAll('-', ''),
  }
  const query = new URLSearchParams(Object.entries(params).toSorted()).toString()
  const hash = createHmac('sha512', HASH_SECRET).update(query).digest('hex')
  return request(app).get(`/api/v1/payments/vnpay/ipn?${query}&vnp_SecureHash=${hash}`)
}

describe('expiry batch with a failing order', () => {
  it('FR-PAY-07: one order that cannot be cancelled does not stop the others', async () => {
    const broken = await onlineOrder(30)
    const fine = await onlineOrder(16)
    // Trả kho làm tràn số nguyên nên đơn này huỷ lỗi
    await prisma.sku.updateMany({
      where: { orderItems: { some: { orderId: broken.order.id } } },
      data: { stock: 2_147_483_647 },
    })

    await expect(expireOverdueOrders(NOW)).rejects.toThrow()

    expect((await snapshot(fine.order.id)).status).toBe('CANCELLED')
    expect((await snapshot(broken.order.id)).status).toBe('PENDING')
  })
})
