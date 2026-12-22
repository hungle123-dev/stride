import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { signAccessToken } from '../../src/utils/tokens.ts'
import { resetDatabase } from '../support/database.ts'
import {
  makeAddress,
  makeCartItem,
  makeColorway,
  makeImage,
  makeProduct,
  makeSku,
  makeUser,
} from '../support/factories.ts'

const app = createApp()
const ORDER_CODE = /^STR-\d{6}-[2-9A-HJ-NP-Z]{6}$/

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

let keys = 0

async function customer() {
  const user = await makeUser()
  const address = await makeAddress(user.id, { recipientName: 'Lê Hùng', street: '12 Lê Lợi' })
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  return {
    user,
    address,
    order: (body: object, key: string | null = `test-key-${++keys}`) => {
      const req = request(app).post('/api/v1/orders').set('Authorization', `Bearer ${token}`)
      return (key === null ? req : req.set('Idempotency-Key', key)).send(body)
    },
  }
}

/** SKU 1.000.000 đ, đủ để thử cả phí giao hàng (dưới 2 triệu) lẫn miễn phí. */
async function sku(stock: number, data: { price?: number; size?: string } = {}) {
  const product = await makeProduct({ name: 'Pegasus 41' })
  const colorway = await makeColorway({
    productId: product.id,
    name: 'Đen',
    styleCode: `PG-${++keys}`,
    price: data.price ?? 1_000_000,
  })
  await makeImage({ colorwayId: colorway.id, url: 'https://img.example/pg.png', alt: 'Pegasus' })
  return makeSku({ colorwayId: colorway.id, stock, size: data.size ?? '42' })
}

async function stockOf(skuId: string) {
  return (await prisma.sku.findUniqueOrThrow({ where: { id: skuId } })).stock
}

describe('POST /api/v1/orders', () => {
  it('FR-ORD-01, FR-ORD-02, FR-ORD-05, FR-ORD-11: places the whole cart, takes stock, empties the cart', async () => {
    const me = await customer()
    const a = await sku(5)
    const b = await sku(3, { size: '43' })
    await makeCartItem(me.user.id, a.id, { quantity: 2 })
    await makeCartItem(me.user.id, b.id, { quantity: 1 })

    const res = await me.order({
      addressId: me.address.id,
      expectedTotal: 3_000_000,
      note: ' Giao giờ hành chính ',
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      status: 'PENDING',
      paymentMethod: 'COD',
      paymentStatus: 'UNPAID',
      subtotal: 3_000_000,
      shippingFee: 0,
      total: 3_000_000,
      note: 'Giao giờ hành chính',
      shippingAddress: { recipientName: 'Lê Hùng', street: '12 Lê Lợi' },
      history: [{ fromStatus: null, toStatus: 'PENDING', reason: null }],
    })
    expect(res.body.code).toMatch(ORDER_CODE)
    expect(res.body.items).toHaveLength(2)
    expect(await stockOf(a.id)).toBe(3)
    expect(await stockOf(b.id)).toBe(2)
    expect(await prisma.cartItem.count()).toBe(0)
    expect(await prisma.orderStatusHistory.count()).toBe(1)
  })

  it('BR-07: charges the shipping fee below the free-shipping threshold', async () => {
    const me = await customer()
    const a = await sku(5)
    await makeCartItem(me.user.id, a.id, { quantity: 1 })

    const res = await me.order({ addressId: me.address.id, expectedTotal: 1_030_000 })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ subtotal: 1_000_000, shippingFee: 30_000, total: 1_030_000 })
  })

  it('FR-ORD-02, BR-05: rolls back every line when one SKU is short', async () => {
    const me = await customer()
    const a = await sku(5)
    const b = await sku(1, { size: '43' })
    await makeCartItem(me.user.id, a.id, { quantity: 2 })
    await makeCartItem(me.user.id, b.id, { quantity: 1 })
    await prisma.sku.update({ where: { id: b.id }, data: { stock: 0 } })

    const res = await me.order({ addressId: me.address.id, expectedTotal: 3_000_000 })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('OUT_OF_STOCK')
    expect(res.body.errors).toEqual([{ skuId: b.id, requested: 1, available: 0 }])
    expect(await stockOf(a.id)).toBe(5)
    expect(await prisma.order.count()).toBe(0)
    expect(await prisma.cartItem.count()).toBe(2)
  })

  it('FR-ORD-03: refuses with the new total when the price changed, without taking stock', async () => {
    const me = await customer()
    const a = await sku(5)
    await makeCartItem(me.user.id, a.id, { quantity: 1 })
    await prisma.colorway.updateMany({ data: { price: 1_200_000 } })

    const res = await me.order({ addressId: me.address.id, expectedTotal: 1_030_000 })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('PRICE_CHANGED')
    expect(res.body.errors).toEqual([{ expectedTotal: 1_030_000, total: 1_230_000 }])
    expect(await stockOf(a.id)).toBe(5)
    expect(await prisma.order.count()).toBe(0)
  })

  it('BR-11: keeps the snapshot after the product changes', async () => {
    const me = await customer()
    const a = await sku(5)
    await makeCartItem(me.user.id, a.id, { quantity: 2 })
    const placed = await me.order({ addressId: me.address.id, expectedTotal: 2_000_000 })
    await prisma.colorway.updateMany({ data: { price: 1_500_000, name: 'Trắng' } })
    await prisma.address.update({
      where: { id: me.address.id },
      data: { street: '99 Hai Bà Trưng' },
    })

    const item = await prisma.orderItem.findFirstOrThrow({ include: { order: true } })

    expect(placed.status).toBe(201)
    expect(item).toMatchObject({
      productName: 'Pegasus 41',
      colorwayName: 'Đen',
      size: '42',
      imageUrl: 'https://img.example/pg.png',
      unitPrice: 1_000_000,
      quantity: 2,
      lineTotal: 2_000_000,
    })
    expect(item.order.shipStreet).toBe('12 Lê Lợi')
  })

  it('FR-ORD-02: two orders locking the same SKUs in opposite order both succeed', async () => {
    const a = await sku(10)
    const b = await sku(10, { size: '43' })
    const first = await customer()
    const second = await customer()
    await makeCartItem(first.user.id, a.id, { quantity: 1, createdAt: new Date('2026-12-01') })
    await makeCartItem(first.user.id, b.id, { quantity: 1, createdAt: new Date('2026-12-02') })
    await makeCartItem(second.user.id, b.id, { quantity: 1, createdAt: new Date('2026-12-01') })
    await makeCartItem(second.user.id, a.id, { quantity: 1, createdAt: new Date('2026-12-02') })

    const results = await Promise.all([
      first.order({ addressId: first.address.id, expectedTotal: 2_000_000 }),
      second.order({ addressId: second.address.id, expectedTotal: 2_000_000 }),
    ])

    expect(results.map((res) => res.status)).toEqual([201, 201])
    expect(await stockOf(a.id)).toBe(8)
    expect(await stockOf(b.id)).toBe(8)
  })

  it('FR-ORD-07: refuses an empty cart', async () => {
    const me = await customer()

    const res = await me.order({ addressId: me.address.id, expectedTotal: 0 })

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('CART_EMPTY')
  })

  it('FR-ORD-07: refuses a cart with a line no longer for sale', async () => {
    const me = await customer()
    const a = await sku(5)
    const b = await sku(5, { size: '43' })
    await makeCartItem(me.user.id, a.id, { quantity: 1 })
    await makeCartItem(me.user.id, b.id, { quantity: 1 })
    await prisma.colorway.update({ where: { id: b.colorwayId }, data: { isActive: false } })

    const res = await me.order({ addressId: me.address.id, expectedTotal: 1_030_000 })

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('ITEM_UNAVAILABLE')
    expect(res.body.errors).toEqual([{ skuId: b.id }])
    expect(await stockOf(a.id)).toBe(5)
  })

  it("FR-ORD-01: treats another customer's address as missing", async () => {
    const me = await customer()
    const other = await customer()
    const a = await sku(5)
    await makeCartItem(me.user.id, a.id, { quantity: 1 })

    const res = await me.order({ addressId: other.address.id, expectedTotal: 1_030_000 })

    expect(res.status).toBe(404)
    expect(await stockOf(a.id)).toBe(5)
  })

  it('FR-ORD-04: requires a well-formed Idempotency-Key header', async () => {
    const me = await customer()
    const body = { addressId: me.address.id, expectedTotal: 0 }

    const missing = await me.order(body, null)
    const malformed = await me.order(body, 'short')

    expect(missing.status).toBe(400)
    expect(missing.body.errors).toEqual([{ path: 'idempotency-key', message: expect.any(String) }])
    expect(malformed.status).toBe(400)
  })

  it('FR-ORD-04: a key already used for another order is refused', async () => {
    const me = await customer()
    const a = await sku(5)
    await makeCartItem(me.user.id, a.id, { quantity: 1 })
    const body = { addressId: me.address.id, expectedTotal: 1_030_000 }
    await me.order(body, 'same-key-123')
    await makeCartItem(me.user.id, a.id, { quantity: 1 })

    const res = await me.order(body, 'same-key-123')

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED')
    expect(await stockOf(a.id)).toBe(4)
  })

  it('FR-ORD-01: validates the body and needs a signed-in customer', async () => {
    const me = await customer()

    const invalid = await me.order({ addressId: 'x', expectedTotal: -1, extra: true })
    const anonymous = await request(app).post('/api/v1/orders').send({})

    expect(invalid.status).toBe(400)
    expect(anonymous.status).toBe(401)
  })
})
