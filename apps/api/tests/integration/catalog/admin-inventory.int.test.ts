import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeAddress,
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

async function bearer(role: 'ADMIN' | 'CUSTOMER') {
  const user = await makeUser({ role })
  return { user, auth: `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}` }
}

async function admin() {
  const { auth } = await bearer('ADMIN')
  return {
    get: (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth),
    put: (path: string, body: object) =>
      request(app).put(`/api/v1${path}`).set('Authorization', auth).send(body),
  }
}

describe('PUT /api/v1/admin/skus/:id/stock', () => {
  it('FR-ADM-03: sets the stock and bumps the version', async () => {
    const staff = await admin()
    const sku = await makeSku({ stock: 2 })

    const res = await staff.put(`/admin/skus/${sku.id}/stock`, { stock: 10, version: 0 })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: sku.id, size: '42', stock: 10, version: 1 })
  })

  it('FR-ADM-03: refuses a stale version → 409 VERSION_CONFLICT with the current stock', async () => {
    const staff = await admin()
    const sku = await makeSku({ stock: 2 })
    await staff.put(`/admin/skus/${sku.id}/stock`, { stock: 8, version: 0 })

    const res = await staff.put(`/admin/skus/${sku.id}/stock`, { stock: 5, version: 0 })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('VERSION_CONFLICT')
    expect(res.body.errors).toEqual([{ stock: 8, version: 1 }])
    expect((await prisma.sku.findUniqueOrThrow({ where: { id: sku.id } })).stock).toBe(8)
  })

  it('FR-ADM-03: an order taking stock makes the version staff saw stale', async () => {
    const staff = await admin()
    const sku = await makeSku({ stock: 3 })
    const buyer = await bearer('CUSTOMER')
    const address = await makeAddress({ userId: buyer.user.id })
    await makeCartItem({ userId: buyer.user.id, skuId: sku.id, quantity: 1 })
    const order = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', buyer.auth)
      .set('Idempotency-Key', 'inventory-test')
      .send({ addressId: address.id, expectedTotal: 3_290_000 })
    expect(order.status).toBe(201)

    // Nhân viên vẫn thấy tồn 3, version 0, và định nhập 10 cho cả lô
    const res = await staff.put(`/admin/skus/${sku.id}/stock`, { stock: 10, version: 0 })

    expect(res.status).toBe(409)
    expect(res.body.errors).toEqual([{ stock: 2, version: 1 }])
  })

  it('FR-ADM-03: rejects a negative stock → 400, an unknown SKU → 404', async () => {
    const staff = await admin()
    const sku = await makeSku()

    const negative = await staff.put(`/admin/skus/${sku.id}/stock`, { stock: -1, version: 0 })
    const unknown = await staff.put('/admin/skus/01970000-0000-7000-8000-000000000000/stock', {
      stock: 1,
      version: 0,
    })

    expect(negative.status).toBe(400)
    expect(negative.body.errors[0].path).toBe('stock')
    expect(unknown.status).toBe(404)
  })
})

describe('GET /api/v1/admin/skus/low-stock', () => {
  it('FR-ADM-04: lists active SKUs at or below 3 by default, lowest first', async () => {
    const staff = await admin()
    const product = await makeProduct({ name: 'Pegasus 41' })
    const colorway = await makeColorway({ productId: product.id, styleCode: 'PG-001', name: 'Đen' })
    const three = await makeSku({ colorwayId: colorway.id, size: '42', stock: 3 })
    const zero = await makeSku({ colorwayId: colorway.id, size: '43', sizeOrder: 430, stock: 0 })
    await makeSku({ colorwayId: colorway.id, size: '44', sizeOrder: 440, stock: 4 })
    const hidden = await makeColorway({ isActive: false })
    await makeSku({ colorwayId: hidden.id, stock: 0 })

    const res = await staff.get('/admin/skus/low-stock')

    expect(res.status).toBe(200)
    expect(res.body.meta.total).toBe(2)
    expect(res.body.data.map((row: { id: string }) => row.id)).toEqual([zero.id, three.id])
    expect(res.body.data[0]).toEqual({
      id: zero.id,
      size: '43',
      stock: 0,
      version: 0,
      colorway: {
        id: colorway.id,
        styleCode: 'PG-001',
        name: 'Đen',
        product: { id: product.id, name: 'Pegasus 41' },
      },
    })
  })

  it('FR-ADM-04: takes another threshold', async () => {
    const staff = await admin()
    await makeSku({ stock: 4 })

    const none = await staff.get('/admin/skus/low-stock?threshold=3')
    const some = await staff.get('/admin/skus/low-stock?threshold=5')

    expect(none.body.meta.total).toBe(0)
    expect(some.body.meta.total).toBe(1)
  })
})
