import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeAddress,
  makeCartItem,
  makeOrder,
  makePayment,
  makeSku,
  makeUser,
} from '../../support/factories.ts'
import { waitForBlockedQuery } from '../../support/locks.ts'

const app = createApp()
/** Giá mặc định của factory, trên ngưỡng miễn phí giao hàng. */
const PRICE = 3_290_000

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function customer() {
  const user = await makeUser()
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  const auth = (req: request.Test) => req.set('Authorization', `Bearer ${token}`)
  return {
    user,
    cancel: (code: string, body?: object) =>
      auth(request(app).post(`/api/v1/orders/${code}/cancellation`)).send(body),
    /** Đặt thật qua API: 2 món SKU A, 1 món SKU B. */
    async placeOrder(a: string, b: string) {
      const address = await makeAddress({ userId: user.id })
      await makeCartItem({ userId: user.id, skuId: a, quantity: 2 })
      await makeCartItem({ userId: user.id, skuId: b, quantity: 1 })
      const res = await auth(request(app).post('/api/v1/orders'))
        .set('Idempotency-Key', `cancel-test-${user.id}`)
        .send({ addressId: address.id, expectedTotal: 3 * PRICE })
      expect(res.status).toBe(201)
      return res.body.code as string
    },
  }
}

async function stocks(...skuIds: string[]) {
  const rows = await prisma.sku.findMany({ where: { id: { in: skuIds } } })
  return skuIds.map((id) => rows.find((row) => row.id === id)?.stock)
}

describe('POST /api/v1/orders/{code}/cancellation', () => {
  it('FR-ORD-10, BR-09: cancels a pending order and returns every unit to stock', async () => {
    const me = await customer()
    const a = await makeSku({ stock: 5 })
    const b = await makeSku({ stock: 3 })
    const code = await me.placeOrder(a.id, b.id)

    const res = await me.cancel(code, { reason: ' Đặt nhầm size ' })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ code, status: 'CANCELLED', cancelReason: 'Đặt nhầm size' })
    expect(res.body.cancelledAt).toEqual(expect.any(String))
    expect(res.body.history.map((entry: { toStatus: string }) => entry.toStatus)).toEqual([
      'PENDING',
      'CANCELLED',
    ])
    expect(res.body.history[1]).toMatchObject({ fromStatus: 'PENDING', reason: 'Đặt nhầm size' })
    expect(await stocks(a.id, b.id)).toEqual([5, 3])
    expect((await prisma.order.findUniqueOrThrow({ where: { code } })).version).toBe(1)
  })

  it('FR-ORD-10: a reason is optional', async () => {
    const me = await customer()
    const order = await makeOrder({ userId: me.user.id })

    const res = await me.cancel(order.code)

    expect(res.status).toBe(200)
    expect(res.body.cancelReason).toBeNull()
  })

  it('BR-08: refuses to cancel an order that is no longer pending', async () => {
    const me = await customer()
    const confirmed = await makeOrder({ userId: me.user.id, status: 'CONFIRMED' })
    const { skuId } = await prisma.orderItem.findFirstOrThrow({ where: { orderId: confirmed.id } })
    const [stockBefore] = await stocks(skuId)

    const res = await me.cancel(confirmed.code)

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('INVALID_TRANSITION')
    expect(res.body.errors).toEqual([{ from: 'CONFIRMED', to: 'CANCELLED' }])
    expect(stockBefore).toBe(5)
    expect(await stocks(skuId)).toEqual([5])
    expect(await prisma.orderStatusHistory.count()).toBe(1)
  })

  it('BR-08: cancelling twice is refused the second time and stock comes back once', async () => {
    const me = await customer()
    const a = await makeSku({ stock: 5 })
    const b = await makeSku({ stock: 3 })
    const code = await me.placeOrder(a.id, b.id)

    const first = await me.cancel(code)
    const second = await me.cancel(code)

    expect([first.status, second.status]).toEqual([200, 409])
    expect(await stocks(a.id, b.id)).toEqual([5, 3])
  })

  it('BR-09: two cancellations at the same time return stock only once', async () => {
    const me = await customer()
    const a = await makeSku({ stock: 5 })
    const b = await makeSku({ stock: 3 })
    const code = await me.placeOrder(a.id, b.id)

    const results = await Promise.all(Array.from({ length: 5 }, () => me.cancel(code)))

    expect(results.map((res) => res.status).toSorted()).toEqual([200, 409, 409, 409, 409])
    expect(await stocks(a.id, b.id)).toEqual([5, 3])
    expect(await prisma.orderStatusHistory.count({ where: { toStatus: 'CANCELLED' } })).toBe(1)
  })

  it("FR-ORD-09: answers 404 for another customer's order", async () => {
    const me = await customer()
    const other = await customer()
    const theirs = await makeOrder({ userId: other.user.id })

    const res = await me.cancel(theirs.code)

    expect(res.status).toBe(404)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: theirs.id } })).status).toBe(
      'PENDING',
    )
  })

  it('FR-ORD-10: validates the reason and needs a signed-in customer', async () => {
    const me = await customer()
    const order = await makeOrder({ userId: me.user.id })

    const tooLong = await me.cancel(order.code, { reason: 'x'.repeat(501) })
    const anonymous = await request(app).post(`/api/v1/orders/${order.code}/cancellation`)

    expect(tooLong.status).toBe(400)
    expect(anonymous.status).toBe(401)
  })
})

describe('cancelling while a payment is being recorded or waiting', () => {
  it('BR-08: cancels an order that got paid while the request waited for it', async () => {
    const me = await customer()
    const order = await makeOrder({ userId: me.user.id, paymentMethod: 'ONLINE' })
    let cancelled: Promise<request.Response> | undefined

    // Như IPN: đang giữ dòng đơn và chưa commit thì khách bấm huỷ
    await prisma.$transaction(async (tx) => {
      const data = { paymentStatus: 'PAID' as const, version: { increment: 1 } }
      await tx.order.update({ where: { id: order.id }, data })
      cancelled = me.cancel(order.code).then((response) => response)
      await waitForBlockedQuery()
    })

    expect((await cancelled)?.status).toBe(200)
  })

  it('FR-ORD-10: cancelling expires the payment still waiting', async () => {
    const me = await customer()
    const order = await makeOrder({ userId: me.user.id, paymentMethod: 'ONLINE' })
    const payment = await makePayment({ orderId: order.id })

    await me.cancel(order.code)

    const saved = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(saved.status).toBe('EXPIRED')
  })
})
