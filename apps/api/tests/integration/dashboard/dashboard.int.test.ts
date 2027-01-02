import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { vietnamDay } from '../../../src/shared/models/vietnam-day.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeDeliveredOrder } from '../../support/delivered.ts'
import { makeColorway, makeOrder, makeProduct, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
  // Giữa trưa giờ Việt Nam: chạy test sát nửa đêm thì đơn và báo cáo vẫn cùng một ngày
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${vietnamDay(new Date())}T05:00:00Z`) })
})
afterEach(() => {
  vi.useRealTimers()
})

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)

async function getDashboard(query = '') {
  const admin = await makeUser({ role: 'ADMIN' })
  const token = await signAccessToken({ userId: admin.id, role: 'ADMIN' }, new Date())
  return request(app).get(`/api/v1/admin/dashboard${query}`).set('Authorization', `Bearer ${token}`)
}

async function makeSkuOf(name: string, stock: number) {
  const product = await makeProduct({ name })
  const colorway = await makeColorway({ productId: product.id })
  return makeSku({ colorwayId: colorway.id, stock })
}

describe('GET /api/v1/admin/dashboard', () => {
  it('FR-ADM-08: counts goods minus discount of delivered orders by delivery day (BR-25)', async () => {
    await makeDeliveredOrder({ unitPrice: 500_000, discount: 50_000, shippingFee: 40_000 })
    await makeDeliveredOrder({ unitPrice: 300_000, deliveredAt: daysAgo(7) })
    await makeOrder({ status: 'SHIPPING' })

    const res = await getDashboard()

    expect(res.status).toBe(200)
    expect(res.body.days).toBe(7)
    expect(res.body.revenue).toEqual({ total: 450_000, previous: 300_000, changePercent: 50 })
    expect(res.body.deliveredOrders).toEqual({ total: 1, previous: 1, changePercent: 0 })
    expect(res.body.series.at(-1)).toMatchObject({ revenue: 450_000, previousRevenue: 300_000 })
  })

  it('FR-ADM-08: lists best sellers of the period and the work waiting', async () => {
    const shoe = await makeSkuOf('Giày chạy', 0)
    const shirt = await makeSkuOf('Áo chạy', 2)
    await makeDeliveredOrder({ skuId: shoe.id, quantity: 1 })
    await makeDeliveredOrder({ skuId: shirt.id, quantity: 3 })
    await makeDeliveredOrder({ skuId: shoe.id, quantity: 5, deliveredAt: daysAgo(10) })
    await makeOrder({ status: 'PENDING' })

    const res = await getDashboard('?days=7')

    expect(res.body.bestSellers).toMatchObject([
      { name: 'Áo chạy', quantity: 3 },
      { name: 'Giày chạy', quantity: 1 },
    ])
    expect(res.body.queue).toEqual({
      pendingOrders: 1,
      needsRefund: 0,
      underReview: 0,
      openReturns: 0,
      outOfStock: 1,
      lowStock: 2,
      newReviews: 0,
    })
  })

  it('FR-ADM-08: only offers 7, 14 or 30 days', async () => {
    expect((await getDashboard('?days=30')).body.series).toHaveLength(30)
    expect((await getDashboard('?days=8')).status).toBe(400)
  })
})
