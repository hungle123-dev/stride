import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makeUser } from '../../support/factories.ts'
import { makeShopper } from '../../support/shopper.ts'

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
    get: (path: string) =>
      request(app).get(`/api/v1${path}`).set('Authorization', `Bearer ${token}`),
  }
}

describe('GET /api/v1/orders', () => {
  it('FR-ORD-08: lists my orders newest first with paging', async () => {
    const me = await customer()
    const other = await customer()
    const days = ['2026-12-01', '2026-12-03', '2026-12-02']
    const orders = []
    for (const day of days)
      orders.push(await makeOrder({ userId: me.user.id, createdAt: new Date(`${day}T08:00:00Z`) }))
    await makeOrder({ userId: other.user.id })

    const first = await me.get('/orders?limit=2')
    const second = await me.get('/orders?limit=2&page=2')

    expect(first.status).toBe(200)
    expect(first.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 })
    expect(first.body.data.map((order: { code: string }) => order.code)).toEqual([
      orders[1]?.code,
      orders[2]?.code,
    ])
    expect(first.body.data[0]).toEqual({
      code: orders[1]?.code,
      status: 'PENDING',
      paymentMethod: 'COD',
      paymentStatus: 'UNPAID',
      paymentDueAt: null,
      total: 3_290_000,
      itemCount: 1,
      firstItem: { productName: 'Sản phẩm', imageUrl: null },
      createdAt: '2026-12-03T08:00:00.000Z',
    })
    expect(second.body.data.map((order: { code: string }) => order.code)).toEqual([orders[0]?.code])
  })

  it('FR-ORD-08: answers an empty page when I have no orders', async () => {
    const me = await customer()

    const res = await me.get('/orders')

    expect(res.body).toEqual({ data: [], meta: { page: 1, limit: 24, total: 0, totalPages: 0 } })
  })

  it('FR-ORD-08: rejects a bad page and needs a signed-in customer', async () => {
    const me = await customer()

    expect((await me.get('/orders?limit=49')).status).toBe(400)
    expect((await me.get('/orders?status=PENDING')).status).toBe(400)
    expect((await request(app).get('/api/v1/orders')).status).toBe(401)
  })
})

describe('GET /api/v1/orders/{code}', () => {
  it('FR-ORD-08, FR-ORD-11: shows one order with its status history', async () => {
    const me = await customer()
    const order = await makeOrder({ userId: me.user.id, note: 'Gọi trước khi giao' })

    const res = await me.get(`/orders/${order.code.toLowerCase()}`)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      code: order.code,
      status: 'PENDING',
      total: 3_290_000,
      note: 'Gọi trước khi giao',
      shippingAddress: { recipientName: 'Nguyễn An', street: '12 Kim Mã' },
      items: [{ productName: 'Sản phẩm', size: '42', quantity: 1, lineTotal: 3_290_000 }],
      history: [{ fromStatus: null, toStatus: 'PENDING', reason: null }],
    })
  })

  it("FR-ORD-09: answers 404 for another customer's order", async () => {
    const me = await customer()
    const other = await customer()
    const theirs = await makeOrder({ userId: other.user.id })

    const res = await me.get(`/orders/${theirs.code}`)

    expect(res.status).toBe(404)
    expect(res.body.code).toBe('NOT_FOUND')
  })

  it('BR-13: an order stays visible after its product is hidden', async () => {
    const me = await customer()
    const order = await makeOrder({ userId: me.user.id })
    await prisma.product.updateMany({ data: { isActive: false } })
    await prisma.colorway.updateMany({ data: { isActive: false } })

    const res = await me.get(`/orders/${order.code}`)

    expect(res.status).toBe(200)
    expect(res.body.items).toHaveLength(1)
  })

  it('FR-ORD-08: rejects a malformed code', async () => {
    const me = await customer()

    expect((await me.get('/orders/STR-1')).status).toBe(400)
  })
})

describe('GET /api/v1/orders/:code items', () => {
  it('FR-ORD-09: links each line to the current slug of its product', async () => {
    const me = await makeShopper(app)
    const placed = await me.order({ expectedTotal: 1_000_000 })
    await prisma.product.updateMany({ data: { slug: 'giay-doi-ten' } })

    const res = await me.getOrder(placed.body.code)

    expect(placed.body.items[0].productSlug).toMatch(/^san-pham-/)
    expect(res.body.items[0].productSlug).toBe('giay-doi-ten')
  })
})
