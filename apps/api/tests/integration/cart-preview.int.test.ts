import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { resetDatabase } from '../support/database.ts'
import { makeColorway, makeSku } from '../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const preview = (items: unknown) => request(app).post('/api/v1/cart/preview').send({ items })

describe('POST /api/v1/cart/preview', () => {
  it('FR-CART-07: prices a guest cart without signing in and writes nothing', async () => {
    const colorway = await makeColorway({ price: 800_000, salePrice: 600_000 })
    const first = await makeSku({ colorwayId: colorway.id, stock: 10 })
    const second = await makeSku({ colorwayId: colorway.id, stock: 10, size: '43' })

    const res = await preview([
      { skuId: second.id, quantity: 1 },
      { skuId: first.id, quantity: 2 },
    ])

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      items: [
        { skuId: second.id, quantity: 1, unitPrice: 600_000, originalPrice: 800_000 },
        { skuId: first.id, quantity: 2, lineTotal: 1_200_000 },
      ],
      itemCount: 3,
      subtotal: 1_800_000,
      shippingFee: 30_000,
      total: 1_830_000,
      canCheckout: true,
    })
    expect(await prisma.cart.count()).toBe(0)
  })

  it('FR-CART-07, FR-CART-04: flags lines that are short and drops unknown SKUs', async () => {
    const short = await makeSku({ stock: 1 })

    const res = await preview([
      { skuId: short.id, quantity: 2 },
      { skuId: randomUUID(), quantity: 1 },
    ])

    expect(res.body).toMatchObject({
      items: [{ skuId: short.id, issue: 'INSUFFICIENT_STOCK', maxQuantity: 1 }],
      canCheckout: false,
    })
    // FR-CAT-08: giỏ công khai cũng không lộ số tồn
    expect(res.body.items[0]).not.toHaveProperty('stock')
  })

  it('FR-CART-07, BR-10: refuses quantities outside 1–5 and more than 20 lines', async () => {
    const tooMany = await preview([{ skuId: randomUUID(), quantity: 6 }])
    const tooLong = await preview(
      Array.from({ length: 21 }, () => ({ skuId: randomUUID(), quantity: 1 })),
    )

    expect([tooMany.status, tooMany.body.code]).toEqual([422, 'INVALID_QUANTITY'])
    expect([tooLong.status, tooLong.body.code]).toEqual([400, 'VALIDATION_ERROR'])
  })
})
