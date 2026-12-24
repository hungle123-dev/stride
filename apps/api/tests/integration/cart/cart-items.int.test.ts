import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeCartItem,
  makeColorway,
  makeProduct,
  makeSku,
  makeUser,
} from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function customer() {
  const user = await makeUser()
  const auth = {
    Authorization: `Bearer ${await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())}`,
  }
  return {
    user,
    put: (skuId: string, body: Record<string, unknown>) =>
      request(app).put(`/api/v1/cart/items/${skuId}`).set(auth).send(body),
    removeLine: (skuId: string) => request(app).delete(`/api/v1/cart/items/${skuId}`).set(auth),
    clear: () => request(app).delete('/api/v1/cart').set(auth),
  }
}

const lines = (userId: string) =>
  prisma.cartItem.findMany({ where: { cart: { userId } }, select: { skuId: true, quantity: true } })

describe('PUT /api/v1/cart/items/:skuId', () => {
  it('FR-CART-02: creates the line, replaces the quantity and repeats to the same result', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 10 })

    const created = await me.put(sku.id, { quantity: 2 })
    await me.put(sku.id, { quantity: 4 })
    const repeated = await me.put(sku.id, { quantity: 4 })

    expect(created.status).toBe(200)
    expect(created.body.items[0]).toMatchObject({ skuId: sku.id, quantity: 2 })
    expect(repeated.body).toMatchObject({ itemCount: 4 })
    expect(await lines(me.user.id)).toEqual([{ skuId: sku.id, quantity: 4 }])
    // Thêm vào giỏ không giữ hàng (BR-04)
    expect((await prisma.sku.findUniqueOrThrow({ where: { id: sku.id } })).stock).toBe(10)
  })

  it.each([0, 6, -1])('FR-CART-02: quantity %i → 422 INVALID_QUANTITY', async (quantity) => {
    const me = await customer()
    const sku = await makeSku()

    const res = await me.put(sku.id, { quantity })

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('INVALID_QUANTITY')
    expect(await prisma.cart.count()).toBe(0)
  })

  it('FR-CART-03: more than in stock → 409 INSUFFICIENT_STOCK with the most that can be added', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 2 })
    const soldOut = await makeSku({ stock: 0 })

    const res = await me.put(sku.id, { quantity: 3 })

    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      errors: [{ skuId: sku.id, maxQuantity: 2 }],
    })
    expect((await me.put(soldOut.id, { quantity: 1 })).body.errors).toEqual([
      { skuId: soldOut.id, maxQuantity: 0 },
    ])
  })

  it('FR-CART-02: the 21st line → 422 CART_FULL, but changing an existing line still works', async () => {
    const me = await customer()
    const skus = await Promise.all(Array.from({ length: 21 }, () => makeSku()))
    for (const sku of skus.slice(0, 20)) await makeCartItem({ userId: me.user.id, skuId: sku.id })

    const full = await me.put(skus[20]!.id, { quantity: 1 })

    expect(full.status).toBe(422)
    expect(full.body.code).toBe('CART_FULL')
    expect((await me.put(skus[0]!.id, { quantity: 3 })).status).toBe(200)
  })

  it('FR-CART-02: concurrent adds cannot pass 20 lines', async () => {
    const me = await customer()
    const skus = await Promise.all(Array.from({ length: 23 }, () => makeSku()))
    for (const sku of skus.slice(0, 18)) await makeCartItem({ userId: me.user.id, skuId: sku.id })

    const results = await Promise.all(skus.slice(18).map((sku) => me.put(sku.id, { quantity: 1 })))

    expect(results.map((r) => r.status).toSorted()).toEqual([200, 200, 422, 422, 422])
    expect(await lines(me.user.id)).toHaveLength(20)
  })

  it('BR-13: answers 422 ITEM_UNAVAILABLE for a hidden product and 404 for an unknown SKU', async () => {
    const me = await customer()
    const hidden = await makeSku({
      colorwayId: (await makeColorway({ productId: (await makeProduct({ isActive: false })).id }))
        .id,
    })

    expect((await me.put(hidden.id, { quantity: 1 })).body.code).toBe('ITEM_UNAVAILABLE')
    expect((await me.put('0190f0e0-0000-7000-8000-00000000abcd', { quantity: 1 })).status).toBe(404)
  })

  it('FR-CART-02: validates the body and the SKU id', async () => {
    const me = await customer()
    const sku = await makeSku()

    expect((await me.put(sku.id, { quantity: 1.5 })).body.code).toBe('VALIDATION_ERROR')
    expect((await me.put(sku.id, { quantity: '2' })).status).toBe(400)
    expect((await me.put(sku.id, { quantity: 1, price: 1 })).status).toBe(400)
    expect((await me.put('khong-phai-uuid', { quantity: 1 })).status).toBe(400)
    expect(
      (await request(app).put(`/api/v1/cart/items/${sku.id}`).send({ quantity: 1 })).status,
    ).toBe(401)
  })
})

describe('DELETE /api/v1/cart/items/:skuId and /api/v1/cart', () => {
  it('FR-CART-05: removes one line, then the rest; both answer 204 even when nothing is left', async () => {
    const me = await customer()
    const [a, b] = [await makeSku(), await makeSku()]
    await makeCartItem({ userId: me.user.id, skuId: a.id })
    await makeCartItem({ userId: me.user.id, skuId: b.id })
    const someoneElse = await makeUser()
    await makeCartItem({ userId: someoneElse.id, skuId: a.id })

    expect((await me.removeLine(a.id)).status).toBe(204)
    expect(await lines(me.user.id)).toEqual([{ skuId: b.id, quantity: 1 }])
    expect((await me.clear()).status).toBe(204)
    expect(await lines(me.user.id)).toEqual([])
    expect((await me.removeLine(a.id)).status).toBe(204)
    expect((await me.clear()).status).toBe(204)
    expect(await lines(someoneElse.id)).toHaveLength(1)
  })
})
