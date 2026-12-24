import { createHmac } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeAddress, makeCartItem, makeOrder, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()
const PRICE = 3_290_000
// Giá trị mặc định của config.ts ở môi trường test
const TMN_CODE = 'DEVONLY0'
const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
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

/** Giờ Việt Nam dạng `yyyyMMddHHmmss`, như VNPay đòi. */
const vnpayTime = (ms: number) =>
  new Date(ms + 7 * 60 * 60 * 1000).toISOString().replace(/\D/g, '').slice(0, 14)

/** Kiểm chữ ký như VNPay: HMAC-SHA512 trên phần query đứng trước `vnp_SecureHash`. */
function expectSignedForVnpay(url: URL): void {
  const [signed, hash] = url.search.slice(1).split('&vnp_SecureHash=')
  const names = (signed ?? '').split('&').map((pair) => pair.split('=')[0] ?? '')
  expect(names).toEqual(names.toSorted())
  expect(hash).toBe(
    createHmac('sha512', HASH_SECRET)
      .update(signed ?? '')
      .digest('hex'),
  )
}

describe('POST /api/v1/orders with paymentMethod ONLINE', () => {
  it('FR-PAY-01: records one PENDING payment for the total and returns a signed VNPay paymentUrl', async () => {
    const { place } = await customerWithCart()

    const res = await place({ paymentMethod: 'ONLINE' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ paymentMethod: 'ONLINE', paymentStatus: 'UNPAID' })
    // WEB-22: web đếm ngược tới hạn trả (BR-14)
    expect(res.body.paymentDueAt).toBe(
      new Date(Date.parse(res.body.createdAt) + TTL_MS).toISOString(),
    )
    const payments = await prisma.payment.findMany()
    expect(payments).toEqual([expect.objectContaining({ status: 'PENDING', amount: 2 * PRICE })])
    const url = new URL(res.body.paymentUrl)
    expect(url.origin + url.pathname).toBe('https://sandbox.vnpayment.vn/paymentv2/vpcpay.html')
    const { vnp_SecureHash: _hash, ...params } = Object.fromEntries(url.searchParams)
    expect(params).toEqual({
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: TMN_CODE,
      vnp_Amount: String(2 * PRICE * 100),
      vnp_CurrCode: 'VND',
      vnp_TxnRef: payments[0]?.id.replaceAll('-', ''),
      vnp_OrderInfo: `Thanh toan don ${res.body.code}`,
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      vnp_ReturnUrl: `http://localhost:5173/tai-khoan/don-hang/${res.body.code}`,
      vnp_IpAddr: '127.0.0.1',
      vnp_CreateDate: vnpayTime(payments[0]?.createdAt.getTime() ?? 0),
      vnp_ExpireDate: vnpayTime(Date.parse(res.body.createdAt) + TTL_MS),
    })
    expectSignedForVnpay(url)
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
