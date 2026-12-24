import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeShopper } from '../../support/shopper.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const SHIPPING_OPTIONS = [
  { method: 'STANDARD', fee: 0, minDays: 2, maxDays: 4 },
  { method: 'EXPRESS', fee: 40_000, minDays: 1, maxDays: 2 },
]

describe('POST /api/v1/checkout/quote', () => {
  it('FR-ORD-12, BR-07: prices the cart with standard shipping by default', async () => {
    const me = await makeShopper(app, { quantity: 2 })

    const res = await me.quote({})

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      shippingMethod: 'STANDARD',
      subtotal: 2_000_000,
      shippingFee: 0,
      total: 2_000_000,
      shippingOptions: SHIPPING_OPTIONS,
    })
  })

  it('FR-ORD-12, BR-23: adds the express fee without creating anything', async () => {
    const me = await makeShopper(app)

    const res = await me.quote({ shippingMethod: 'EXPRESS' })

    expect(res.body).toMatchObject({
      shippingMethod: 'EXPRESS',
      shippingFee: 40_000,
      total: 1_040_000,
    })
    expect(await prisma.order.count()).toBe(0)
    expect(await prisma.cartItem.count()).toBe(1)
  })

  it('FR-ORD-07: refuses an empty cart', async () => {
    const me = await makeShopper(app, { quantity: 0 })

    const res = await me.quote({})

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('CART_EMPTY')
  })

  it('FR-ORD-12: rejects an unknown shipping method', async () => {
    const me = await makeShopper(app)

    const res = await me.quote({ shippingMethod: 'DRONE' })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
  })

  it('FR-ORD-12: requires a signed-in customer', async () => {
    const res = await request(app).post('/api/v1/checkout/quote').send({})

    expect(res.status).toBe(401)
  })
})

describe('POST /api/v1/orders with a shipping method', () => {
  it('FR-ORD-12, BR-23: stores the method and fee, and shows them on the order', async () => {
    const me = await makeShopper(app)

    const res = await me.order({ shippingMethod: 'EXPRESS', expectedTotal: 1_040_000 })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      shippingMethod: 'EXPRESS',
      shippingFee: 40_000,
      total: 1_040_000,
    })
    const detail = await me.getOrder(res.body.code)
    expect(detail.body.shippingMethod).toBe('EXPRESS')
  })

  it('BR-06: answers PRICE_CHANGED when the total was quoted for another method', async () => {
    const me = await makeShopper(app)

    const res = await me.order({ shippingMethod: 'EXPRESS', expectedTotal: 1_000_000 })

    expect(res.body.code).toBe('PRICE_CHANGED')
    expect(res.body.errors).toEqual([{ expectedTotal: 1_000_000, total: 1_040_000 }])
  })

  it('FR-ORD-04: reusing a key with another shipping method is rejected', async () => {
    const me = await makeShopper(app)
    await me.order({ expectedTotal: 1_000_000 }, 'same-key-0001')

    const res = await me.order(
      { shippingMethod: 'EXPRESS', expectedTotal: 1_000_000 },
      'same-key-0001',
    )

    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED')
  })

  it('FR-ORD-04: an explicit STANDARD replays an order placed without the field', async () => {
    const me = await makeShopper(app)
    const first = await me.order({ expectedTotal: 1_000_000 }, 'same-key-0002')

    const res = await me.order(
      { shippingMethod: 'STANDARD', expectedTotal: 1_000_000 },
      'same-key-0002',
    )

    expect(res.status).toBe(200)
    expect(res.body.code).toBe(first.body.code)
  })
})
