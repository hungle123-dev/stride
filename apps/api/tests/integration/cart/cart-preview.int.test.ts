import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeSku } from '../../support/factories.ts'

const app = createApp()
const UNKNOWN_SKU = '01970000-0000-7000-8000-000000000000'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const preview = (items: { skuId: string; quantity: number }[]) =>
  request(app).post('/api/v1/cart/preview').send({ items })

async function sku(price: number, stock = 10) {
  return makeSku({ colorwayId: (await makeColorway({ price })).id, stock })
}

describe('POST /api/v1/cart/preview', () => {
  it('FR-CART-07: prices a guest cart at current prices, in the order sent, without signing in', async () => {
    const [first, second] = [await sku(1_000_000), await sku(500_000, 1)]

    const res = await preview([
      { skuId: second.id, quantity: 2 },
      { skuId: first.id, quantity: 1 },
    ])

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      itemCount: 3,
      subtotal: 2_000_000,
      shippingFee: 0,
      total: 2_000_000,
      canCheckout: false,
      missing: [],
    })
    expect(res.body.items).toMatchObject([
      { skuId: second.id, issue: 'INSUFFICIENT_STOCK', maxQuantity: 1, lineTotal: 1_000_000 },
      { skuId: first.id, issue: null, unitPrice: 1_000_000 },
    ])
    expect(await prisma.cart.count()).toBe(0)
  })

  it('FR-CART-07: lists SKUs that no longer exist instead of failing', async () => {
    const known = await sku(1_000_000)

    const res = await preview([
      { skuId: UNKNOWN_SKU, quantity: 1 },
      { skuId: known.id, quantity: 1 },
    ])

    expect(res.body.missing).toEqual([UNKNOWN_SKU])
    expect(res.body.items).toHaveLength(1)
  })

  it('BR-10: rejects a quantity above five', async () => {
    const known = await sku(1_000_000)

    const res = await preview([{ skuId: known.id, quantity: 6 }])

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('INVALID_QUANTITY')
  })
})
