import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeOrder, makeProduct, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)

async function listSkus(query = '') {
  const admin = await makeUser({ role: 'ADMIN' })
  const token = await signAccessToken({ userId: admin.id, role: 'ADMIN' }, new Date())
  return request(app).get(`/api/v1/admin/skus${query}`).set('Authorization', `Bearer ${token}`)
}

async function makeStocked(name: string, stock: number, isActive = true) {
  const product = await makeProduct({ name })
  const colorway = await makeColorway({ productId: product.id, isActive })
  return makeSku({ colorwayId: colorway.id, stock })
}

/** Ba SKU đang bán tồn 0, 2, 9 và một SKU đã ẩn tồn 0. */
async function makeShelf() {
  const out = await makeStocked('Giày chạy', 0)
  const low = await makeStocked('Áo gió', 2)
  const plenty = await makeStocked('Quần ngắn', 9)
  const hidden = await makeStocked('Giày cũ', 0, false)
  return { out, low, plenty, hidden }
}

const ids = (res: request.Response) => res.body.data.map((sku: { id: string }) => sku.id)

describe('GET /api/v1/admin/skus', () => {
  it('FR-ADM-10: lists every SKU, hidden ones included, least stock first', async () => {
    const { out, low, plenty, hidden } = await makeShelf()

    const res = await listSkus()

    expect(res.body.meta.total).toBe(4)
    expect(ids(res).slice(2)).toEqual([low.id, plenty.id])
    expect(ids(res).slice(0, 2)).toEqual(expect.arrayContaining([out.id, hidden.id]))
    expect(res.body.data.find((sku: { id: string }) => sku.id === hidden.id)).toMatchObject({
      isActive: false,
      stock: 0,
      colorway: { image: null, product: { name: 'Giày cũ' } },
    })
  })

  it('FR-ADM-10: narrows to low or sold out SKUs on sale', async () => {
    const { out, low } = await makeShelf()

    expect(ids(await listSkus('?stock=low'))).toEqual([out.id, low.id])
    expect(ids(await listSkus('?stock=out'))).toEqual([out.id])
  })

  it('FR-ADM-04: counts what is ordered but still on the shelf', async () => {
    const sku = await makeStocked('Giày chạy', 5)
    for (const status of ['PENDING', 'CONFIRMED', 'SHIPPING', 'CANCELLED'] as const) {
      const cancelledAt = status === 'CANCELLED' ? new Date() : undefined
      await makeOrder({ status, ...(cancelledAt && { cancelledAt }) }, { skuId: sku.id })
    }

    expect((await listSkus()).body.data[0]).toMatchObject({ stock: 5, awaiting: 2 })
  })

  it('FR-ADM-10: searches names without accents', async () => {
    const { low } = await makeShelf()

    expect(ids(await listSkus('?q=ao+gio'))).toEqual([low.id])
  })
})
