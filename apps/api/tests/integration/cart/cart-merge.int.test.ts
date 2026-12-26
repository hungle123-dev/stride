import { randomUUID } from 'node:crypto'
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
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  return {
    user,
    merge: (items: unknown, mergeId?: string) =>
      request(app)
        .post('/api/v1/cart/merge')
        .set('Authorization', `Bearer ${token}`)
        .send({ items, ...(mergeId !== undefined && { mergeId }) }),
  }
}

const lines = (userId: string) =>
  prisma.cartItem.findMany({
    where: { cart: { userId } },
    orderBy: { skuId: 'asc' },
    select: { skuId: true, quantity: true },
  })

describe('POST /api/v1/cart/merge', () => {
  it('FR-CART-06: sums the same SKU, adds new lines and returns the whole cart', async () => {
    const me = await customer()
    const kept = await makeSku({ stock: 10 })
    const fresh = await makeSku({ stock: 10, size: '43' })
    await makeCartItem({ userId: me.user.id, skuId: kept.id, quantity: 2 })

    const res = await me.merge([
      { skuId: kept.id, quantity: 1 },
      { skuId: fresh.id, quantity: 2 },
    ])

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ itemCount: 5, adjustments: [] })
    expect(await lines(me.user.id)).toEqual(
      [
        { skuId: kept.id, quantity: 3 },
        { skuId: fresh.id, quantity: 2 },
      ].toSorted((a, b) => a.skuId.localeCompare(b.skuId)),
    )
  })

  it('FR-CART-06: a merge sent again with the same mergeId adds nothing', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 10 })
    const mergeId = randomUUID()
    const items = [{ skuId: sku.id, quantity: 2 }]

    const [first, second] = await Promise.all([me.merge(items, mergeId), me.merge(items, mergeId)])
    const third = await me.merge(items, mergeId)

    expect([first.status, second.status, third.status]).toEqual([200, 200, 200])
    expect(third.body).toMatchObject({ itemCount: 2, adjustments: [] })
    await me.merge(items, randomUUID())
    expect(await lines(me.user.id)).toEqual([{ skuId: sku.id, quantity: 4 }])
  })

  it('FR-CART-06, BR-10, BR-13: says why a line went in only partly or not at all', async () => {
    const me = await customer()
    const capped = await makeSku({ stock: 10 })
    const short = await makeSku({ stock: 1, size: '43' })
    const soldOut = await makeSku({ stock: 0, size: '44' })
    const product = await makeProduct({ isActive: false })
    const stopped = await makeSku({
      colorwayId: (await makeColorway({ productId: product.id })).id,
      stock: 5,
    })
    const unknown = randomUUID()
    await makeCartItem({ userId: me.user.id, skuId: capped.id, quantity: 4 })

    const res = await me.merge([
      { skuId: capped.id, quantity: 3 },
      { skuId: short.id, quantity: 2 },
      { skuId: soldOut.id, quantity: 1 },
      { skuId: stopped.id, quantity: 1 },
      { skuId: unknown, quantity: 1 },
    ])

    expect(res.status).toBe(200)
    expect(res.body.adjustments).toEqual([
      { skuId: capped.id, requested: 3, added: 1, reason: 'QUANTITY_LIMIT' },
      { skuId: short.id, requested: 2, added: 1, reason: 'INSUFFICIENT_STOCK' },
      { skuId: soldOut.id, requested: 1, added: 0, reason: 'OUT_OF_STOCK' },
      { skuId: stopped.id, requested: 1, added: 0, reason: 'UNAVAILABLE' },
      { skuId: unknown, requested: 1, added: 0, reason: 'UNAVAILABLE' },
    ])
    expect(res.body.itemCount).toBe(6)
  })

  it('FR-CART-06: cuts a line over the limit to 5 instead of losing the whole cart', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 10 })
    const other = await makeSku({ stock: 10 })

    const res = await me.merge([
      { skuId: sku.id, quantity: 6 },
      { skuId: other.id, quantity: 1 },
    ])

    expect(res.status).toBe(200)
    expect(res.body.itemCount).toBe(6)
    expect(res.body.adjustments).toEqual([
      { skuId: sku.id, requested: 6, added: 5, reason: 'QUANTITY_LIMIT' },
    ])
  })

  it('FR-CART-06: rejects a bad guest cart as a whole and writes nothing', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 10 })

    const duplicate = await me.merge([
      { skuId: sku.id, quantity: 1 },
      { skuId: sku.id, quantity: 1 },
    ])

    expect(duplicate.status).toBe(400)
    expect(duplicate.body.code).toBe('VALIDATION_ERROR')
    expect(await lines(me.user.id)).toEqual([])
  })

  it('FR-CART-06: needs a signed-in customer', async () => {
    const res = await request(app).post('/api/v1/cart/merge').send({ items: [] })

    expect(res.status).toBe(401)
  })
})
