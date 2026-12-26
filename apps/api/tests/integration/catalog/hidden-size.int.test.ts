import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeProduct, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)

async function bearer(role: 'ADMIN' | 'CUSTOMER' | 'WAREHOUSE') {
  const user = await makeUser({ role })
  return `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}`
}

const setVisibility = async (skuId: string, isActive: boolean) =>
  request(app)
    .patch(`/api/v1/admin/skus/${skuId}`)
    .set('Authorization', await bearer('ADMIN'))
    .send({ isActive })

/** Một phối màu có size 41 (đã ẩn) và size 42 (đang bán). */
async function makeShoe() {
  const product = await makeProduct({ slug: 'giay-chay', name: 'Giày chạy' })
  const colorway = await makeColorway({ productId: product.id })
  const hidden = await makeSku({ colorwayId: colorway.id, size: '41', stock: 2 })
  const shown = await makeSku({ colorwayId: colorway.id, size: '42', stock: 0 })
  await prisma.sku.update({ where: { id: hidden.id }, data: { isActive: false } })
  return { hidden, shown }
}

describe('PATCH /api/v1/admin/skus/{id}', () => {
  it('FR-ADM-01: hides and shows a size, and logs only real changes', async () => {
    const sku = await makeSku()

    const res = await setVisibility(sku.id, false)
    await setVisibility(sku.id, false)

    expect(res.status).toBe(200)
    expect(res.body.colorways[0].skus[0]).toMatchObject({ id: sku.id, isActive: false })
    expect(await prisma.auditLog.count({ where: { action: 'sku.update' } })).toBe(1)
    expect((await setVisibility(sku.id, true)).body.colorways[0].skus[0].isActive).toBe(true)
  })

  it('FR-ADM-12: warehouse staff cannot hide a size', async () => {
    const sku = await makeSku()

    const res = await request(app)
      .patch(`/api/v1/admin/skus/${sku.id}`)
      .set('Authorization', await bearer('WAREHOUSE'))
      .send({ isActive: false })

    expect(res.status).toBe(403)
  })
})

describe('a hidden size', () => {
  it('BR-13: is missing from the product page, size filter and facets', async () => {
    await makeShoe()

    const detail = await request(app).get('/api/v1/products/giay-chay')
    const filtered = await request(app).get('/api/v1/products?size=41')
    const list = await request(app).get('/api/v1/products')
    const facets = await request(app).get('/api/v1/products/facets')

    expect(detail.body.colorways[0].sizes.map((s: { size: string }) => s.size)).toEqual(['42'])
    expect(filtered.body.meta.total).toBe(0)
    expect(facets.body.size).toEqual([])
    // Size còn bán đã hết, size còn hàng thì ẩn: thẻ phải báo hết hàng
    expect(list.body.data[0].badges).toContain('SOLD_OUT')
  })

  it('BR-13: cannot be added to the cart or subscribed to', async () => {
    const { hidden } = await makeShoe()
    const token = await bearer('CUSTOMER')

    const cart = await request(app)
      .put(`/api/v1/cart/items/${hidden.id}`)
      .set('Authorization', token)
      .send({ quantity: 1 })
    await prisma.sku.update({ where: { id: hidden.id }, data: { stock: 0 } })
    const alert = await request(app)
      .post('/api/v1/me/stock-alerts')
      .set('Authorization', token)
      .send({ skuId: hidden.id })

    expect(cart.body.code).toBe('ITEM_UNAVAILABLE')
    expect(alert.status).toBe(404)
  })

  it('FR-ADM-04: is not counted as running low', async () => {
    await makeShoe()

    const res = await request(app)
      .get('/api/v1/admin/skus?stock=low')
      .set('Authorization', await bearer('ADMIN'))

    expect(res.body.data.map((sku: { size: string }) => sku.size)).toEqual(['42'])
  })
})
