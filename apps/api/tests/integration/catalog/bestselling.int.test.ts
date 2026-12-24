import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeDeliveredOrder } from '../../support/delivered.ts'
import { makeColorway, makeOrder, makeProduct, makeSku } from '../../support/factories.ts'

const app = createApp()
const DAY = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function card(slug: string) {
  const { id } = await makeProduct({ slug })
  return makeSku({ colorwayId: (await makeColorway({ productId: id })).id })
}

describe('GET /api/v1/products?sort=bestselling', () => {
  it('BR-26: orders by units in orders delivered during the last 30 days', async () => {
    const [few, many, old, pending] = [
      await card('few'),
      await card('many'),
      await card('old'),
      await card('pending'),
    ]
    await makeDeliveredOrder({ skuId: few.id, quantity: 2 })
    await makeDeliveredOrder({ skuId: many.id, quantity: 3 })
    await makeDeliveredOrder({ skuId: many.id, quantity: 1, deliveredAt: daysAgo(29) })
    await makeDeliveredOrder({ skuId: old.id, quantity: 5, deliveredAt: daysAgo(31) })
    await makeOrder({}, { skuId: pending.id })

    const res = await request(app).get('/api/v1/products?sort=bestselling')

    expect(res.status).toBe(200)
    const slugs = (res.body.data as { productSlug: string }[]).map((c) => c.productSlug)
    expect(slugs.slice(0, 2)).toEqual(['many', 'few'])
    expect(res.body.meta.total).toBe(4)
  })
})
