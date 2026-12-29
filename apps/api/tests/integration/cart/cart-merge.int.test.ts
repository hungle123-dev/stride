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
    merge: (items: unknown, extra: object = {}) =>
      request(app)
        .post('/api/v1/cart/merge')
        .set('Authorization', `Bearer ${token}`)
        .send({ items, ...extra }),
  }
}

const lines = (userId: string) =>
  prisma.cartItem.findMany({
    where: { cart: { userId } },
    orderBy: { skuId: 'asc' },
    select: { skuId: true, quantity: true },
  })

describe('POST /api/v1/cart/merge', () => {
  it('FR-CART-06: keeps the larger quantity of the same SKU and adds new lines', async () => {
    const me = await customer()
    const more = await makeSku({ stock: 10 })
    const less = await makeSku({ stock: 10, size: '43' })
    const fresh = await makeSku({ stock: 10, size: '44' })
    await makeCartItem({ userId: me.user.id, skuId: more.id, quantity: 1 })
    await makeCartItem({ userId: me.user.id, skuId: less.id, quantity: 4 })

    const res = await me.merge([
      { skuId: more.id, quantity: 3 },
      { skuId: less.id, quantity: 2 },
      { skuId: fresh.id, quantity: 2 },
    ])

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ itemCount: 9, skipped: [] })
    expect(await lines(me.user.id)).toEqual(
      [
        { skuId: more.id, quantity: 3 },
        { skuId: less.id, quantity: 4 },
        { skuId: fresh.id, quantity: 2 },
      ].toSorted((a, b) => a.skuId.localeCompare(b.skuId)),
    )
  })

  it('FR-CART-06: the same merge sent again changes nothing', async () => {
    const me = await customer()
    const sku = await makeSku({ stock: 10 })
    const items = [{ skuId: sku.id, quantity: 2 }]
    // Bản web cũ còn mở vẫn gửi kèm mergeId
    const extra = { mergeId: randomUUID() }

    const [first, second] = await Promise.all([me.merge(items, extra), me.merge(items)])
    const third = await me.merge(items)

    expect([first.status, second.status, third.status]).toEqual([200, 200, 200])
    expect(await lines(me.user.id)).toEqual([{ skuId: sku.id, quantity: 2 }])
  })

  it('FR-CART-06, BR-10: keeps lines the cart can flag and caps a line at 5', async () => {
    const me = await customer()
    const over = await makeSku({ stock: 10 })
    const soldOut = await makeSku({ stock: 0, size: '43' })
    const product = await makeProduct({ isActive: false })
    const stopped = await makeSku({
      colorwayId: (await makeColorway({ productId: product.id })).id,
      stock: 5,
    })
    const zero = await makeSku({ stock: 5 })
    const unknown = randomUUID()

    const res = await me.merge([
      { skuId: over.id, quantity: 6 },
      { skuId: soldOut.id, quantity: 1 },
      { skuId: stopped.id, quantity: 1 },
      { skuId: zero.id, quantity: 0 },
      { skuId: unknown, quantity: 1 },
    ])

    expect(res.status).toBe(200)
    expect(res.body.skipped).toEqual([unknown])
    const items = res.body.items as { skuId: string; quantity: number; issue: string | null }[]
    expect(items.map((item) => [item.skuId, item.quantity, item.issue])).toEqual([
      [over.id, 5, null],
      [soldOut.id, 1, 'OUT_OF_STOCK'],
      [stopped.id, 1, 'UNAVAILABLE'],
    ])
  })

  it('FR-CART-06, BR-10: stops at 20 lines, keeping the guest order', async () => {
    const me = await customer()
    const colorway = await makeColorway()
    const skus = []
    for (let i = 0; i < 22; i += 1) {
      skus.push(await makeSku({ colorwayId: colorway.id, size: `${20 + i}`, stock: 5 }))
    }
    for (const sku of skus.slice(0, 19)) {
      await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 1 })
    }

    const res = await me.merge([
      { skuId: skus[0]!.id, quantity: 2 },
      { skuId: skus[19]!.id, quantity: 1 },
      { skuId: skus[20]!.id, quantity: 1 },
    ])

    expect(res.body.skipped).toEqual([skus[20]!.id])
    expect(res.body.items).toHaveLength(20)
    expect(res.body.itemCount).toBe(21)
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
