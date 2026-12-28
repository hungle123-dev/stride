import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeAddress, makeCartItem, makeOrder, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()
const KEY = '7f9c1e2a-5b8d-4c3e-9a1f-2d6b8e0c4a71'
/** Giá mặc định của factory: 3.290.000 đ, từ 2 triệu thì miễn phí giao hàng. */
const PRICE = 3_290_000

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function customer() {
  const user = await makeUser()
  const address = await makeAddress({ userId: user.id })
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  return {
    user,
    body: (expectedTotal: number) => ({ addressId: address.id, expectedTotal }),
    order: (body: object, key = KEY) =>
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', key)
        .send(body),
  }
}

async function stockOf(skuId: string) {
  return (await prisma.sku.findUniqueOrThrow({ where: { id: skuId } })).stock
}

describe('Idempotency-Key on POST /api/v1/orders', () => {
  it('NFR-03, FR-ORD-04: ten parallel requests with one key make exactly one order', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 5 })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })

    const results = await Promise.all(Array.from({ length: 10 }, () => me.order(me.body(PRICE))))

    expect(results.map((res) => res.status).toSorted()).toEqual([
      200, 200, 200, 200, 200, 200, 200, 200, 200, 201,
    ])
    expect(new Set(results.map((res) => res.body.code)).size).toBe(1)
    expect(await prisma.order.count()).toBe(1)
    expect(await stockOf(sku.id)).toBe(4)
  })

  it('FR-ORD-04: replays the same order even after the cart was emptied', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 5 })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 2 })
    const first = await me.order(me.body(2 * PRICE))
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })

    const again = await me.order(me.body(2 * PRICE))

    expect(first.status).toBe(201)
    expect(again.status).toBe(200)
    expect(again.body).toEqual(first.body)
    expect(await stockOf(sku.id)).toBe(3)
    expect(await prisma.cartItem.count()).toBe(1)
  })

  it('FR-ORD-15: a sixth pending COD order is refused, but an online one is not', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 10 })
    for (let n = 0; n < 5; n++) await makeOrder({ userId: me.user.id })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })

    const cod = await me.order(me.body(PRICE))
    const online = await me.order({ ...me.body(PRICE), paymentMethod: 'ONLINE' }, randomUUID())

    expect(cod.body).toMatchObject({ code: 'ORDER_PENDING_LIMIT' })
    expect(online.status).toBe(201)
    expect(await stockOf(sku.id)).toBe(9)
  })

  it('FR-ORD-04: refuses the same key with a different body', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 5 })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })
    await me.order(me.body(PRICE))

    const res = await me.order({ ...me.body(PRICE), note: 'Giao buổi sáng' })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED')
    expect(await prisma.order.count()).toBe(1)
  })

  it('FR-ORD-04: a business error does not keep the key', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 5 })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })

    const stale = await me.order(me.body(PRICE - 1))
    const retried = await me.order(me.body(PRICE))

    expect(stale.body.code).toBe('PRICE_CHANGED')
    expect(retried.status).toBe(201)
  })

  it('FR-ORD-04: keys belong to one customer', async () => {
    const sku = await makeSku({ stock: 5 })
    const first = await customer()
    const second = await customer()
    await makeCartItem({ userId: first.user.id, skuId: sku.id, quantity: 1 })
    await makeCartItem({ userId: second.user.id, skuId: sku.id, quantity: 1 })

    const a = await first.order(first.body(PRICE))
    const b = await second.order(second.body(PRICE))

    expect([a.status, b.status]).toEqual([201, 201])
    expect(a.body.code).not.toBe(b.body.code)
  })
})

describe('replaying an online order', () => {
  it('BR-14: gives no payment link once the time to pay has passed', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 5 })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })
    const body = { ...me.body(PRICE), paymentMethod: 'ONLINE' }
    const first = await me.order(body)
    expect(first.body.paymentUrl).toEqual(expect.any(String))
    const createdAt = new Date(Date.now() - 16 * 60_000)
    await prisma.order.updateMany({ data: { createdAt } })

    const again = await me.order(body)

    expect([again.status, again.body.paymentUrl]).toEqual([200, null])
  })
})
