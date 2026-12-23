import { createHmac } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { signAccessToken } from '../../src/utils/tokens.ts'
import { resetDatabase } from '../support/database.ts'
import { makeAddress, makeCartItem, makeOrder, makeSku, makeUser } from '../support/factories.ts'

const app = createApp()
const PRICE = 3_290_000
// Giá trị mặc định của config.ts ở môi trường test
const GATEWAY_SECRET = 'dev-only-gateway-secret-dev-only-gateway-secret'
const TTL_MS = 15 * 60 * 1000

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function bearer(role: 'CUSTOMER' | 'ADMIN') {
  const user = await makeUser({ role })
  return { user, auth: `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}` }
}

/** Khách có địa chỉ và 2 đôi trong giỏ; `place` gửi POST /orders với phương thức cho trước. */
async function customerWithCart(stock = 5) {
  const { user, auth } = await bearer('CUSTOMER')
  const address = await makeAddress({ userId: user.id })
  const sku = await makeSku({ stock })
  await makeCartItem({ userId: user.id, skuId: sku.id, quantity: 2 })
  const place = (body: Record<string, unknown> = {}, key = `key-${user.id}`) =>
    request(app)
      .post('/api/v1/orders')
      .set('Authorization', auth)
      .set('Idempotency-Key', key)
      .send({ addressId: address.id, expectedTotal: 2 * PRICE, ...body })
  return { user, place }
}

/** Tính lại chữ ký như cổng sẽ làm: tham số xếp theo tên, `tên=giá trị` nối bằng `&`. */
function expectedSignature(url: URL): string {
  const canonical = [...url.searchParams.entries()]
    .filter(([name]) => name !== 'signature')
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, value]) => `${name}=${value}`)
    .join('&')
  return createHmac('sha256', GATEWAY_SECRET).update(canonical).digest('hex')
}

describe('POST /api/v1/orders with paymentMethod ONLINE', () => {
  it('FR-PAY-01: records one PENDING payment for the total and returns a signed paymentUrl', async () => {
    const { place } = await customerWithCart()

    const res = await place({ paymentMethod: 'ONLINE' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ paymentMethod: 'ONLINE', paymentStatus: 'UNPAID' })
    const payments = await prisma.payment.findMany()
    expect(payments).toEqual([expect.objectContaining({ status: 'PENDING', amount: 2 * PRICE })])
    const url = new URL(res.body.paymentUrl)
    expect(url.origin + url.pathname).toBe('http://localhost:4000/pay')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      paymentId: payments[0]?.id,
      orderCode: res.body.code,
      amount: String(2 * PRICE),
      expiresAt: new Date(Date.parse(res.body.createdAt) + TTL_MS).toISOString(),
      returnUrl: `http://localhost:5173/tai-khoan/don-hang/${res.body.code}`,
      signature: expectedSignature(url),
    })
  })

  it('FR-PAY-01: a COD order, the default, has no payment and paymentUrl null', async () => {
    const { place } = await customerWithCart()

    const res = await place()

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ paymentMethod: 'COD', paymentUrl: null })
    expect(await prisma.payment.count()).toBe(0)
  })

  it('FR-PAY-01: replaying the Idempotency-Key returns the same paymentUrl without a second payment', async () => {
    const { place } = await customerWithCart()
    const first = await place({ paymentMethod: 'ONLINE' })

    const replay = await place({ paymentMethod: 'ONLINE' })

    expect(replay.status).toBe(200)
    expect(replay.body.paymentUrl).toBe(first.body.paymentUrl)
    expect(await prisma.payment.count()).toBe(1)
  })

  it('FR-ORD-04: the same key with another payment method is IDEMPOTENCY_KEY_REUSED', async () => {
    const { place } = await customerWithCart()
    await place()

    const res = await place({ paymentMethod: 'ONLINE' })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED')
  })

  it('FR-PAY-01: a failed order leaves no payment behind', async () => {
    const { place } = await customerWithCart(1)

    const res = await place({ paymentMethod: 'ONLINE' })

    expect(res.body.code).toBe('OUT_OF_STOCK')
    expect(await prisma.payment.count()).toBe(0)
  })

  it('FR-PAY-01: rejects an unknown payment method', async () => {
    const { place } = await customerWithCart()

    const res = await place({ paymentMethod: 'CARD' })

    expect(res.status).toBe(400)
    expect(res.body.errors).toEqual([expect.objectContaining({ path: 'paymentMethod' })])
  })
})

describe('BR-18: confirming an ONLINE order', () => {
  async function adminFor(paymentStatus: 'UNPAID' | 'PAID') {
    const { auth } = await bearer('ADMIN')
    const order = await makeOrder({ paymentMethod: 'ONLINE', paymentStatus })
    const detail = () =>
      request(app).get(`/api/v1/admin/orders/${order.code}`).set('Authorization', auth)
    const confirm = () =>
      request(app)
        .post(`/api/v1/admin/orders/${order.code}/transitions`)
        .set('Authorization', auth)
        .send({ to: 'CONFIRMED', version: 0 })
    return { order, detail, confirm }
  }

  it('BR-18: an unpaid ONLINE order cannot be confirmed and offers only cancellation', async () => {
    const { order, detail, confirm } = await adminFor('UNPAID')

    expect((await detail()).body.allowedTransitions).toEqual(['CANCELLED'])
    const res = await confirm()

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('ORDER_NOT_PAID')
    const after = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(after).toMatchObject({ status: 'PENDING', version: 0 })
  })

  it('BR-18: a paid ONLINE order can be confirmed', async () => {
    const { detail, confirm } = await adminFor('PAID')

    expect((await detail()).body.allowedTransitions).toEqual(['CONFIRMED', 'CANCELLED'])
    expect((await confirm()).status).toBe(200)
  })
})

describe('payments constraints', () => {
  it('FR-PAY-05: an order has at most one PENDING payment', async () => {
    const order = await makeOrder({ paymentMethod: 'ONLINE' })
    await prisma.payment.create({ data: { orderId: order.id, amount: order.total } })

    await expect(
      prisma.payment.create({ data: { orderId: order.id, amount: order.total } }),
    ).rejects.toThrow()
    await prisma.payment.create({
      data: { orderId: order.id, amount: order.total, status: 'EXPIRED' },
    })
    expect(await prisma.payment.count()).toBe(2)
  })

  it('FR-PAY-01: a payment amount must be positive', async () => {
    const order = await makeOrder({ paymentMethod: 'ONLINE' })

    await expect(
      prisma.payment.create({ data: { orderId: order.id, amount: 0 } }),
    ).rejects.toThrow()
  })
})
