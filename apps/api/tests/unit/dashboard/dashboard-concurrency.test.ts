import { describe, expect, it, vi } from 'vitest'
import { getDashboard } from '../../../src/modules/dashboard/services/dashboard.service.ts'

const running = vi.hoisted(() => ({ now: 0, peak: 0 }))
const query = vi.hoisted(() => (result: unknown) => async () => {
  running.peak = Math.max(running.peak, ++running.now)
  await new Promise((resolve) => setTimeout(resolve, 5))
  running.now--
  return result
})

vi.mock('../../../src/modules/catalog/index.ts', () => ({
  countLowStock: query(0),
  LOW_STOCK_MAX: 3,
}))
vi.mock('../../../src/modules/order/index.ts', () => ({ countOrderQueue: query({}) }))
vi.mock('../../../src/modules/review/index.ts', () => ({ countReviewsCreatedSince: query(0) }))
vi.mock('../../../src/modules/dashboard/repositories/sales.repository.ts', () => ({
  findBestSellers: query([]),
  findDailyPlacements: query([]),
  findDailySales: query([]),
}))

vi.mock('../../../src/modules/dashboard/repositories/daily-sales.repository.ts', () => ({
  findStoredSales: query([]),
}))

describe('getDashboard', () => {
  it('FR-ADM-08: reads at most three things at a time', async () => {
    await getDashboard(7, new Date('2026-12-29T03:00:00Z'))

    expect(running.peak).toBe(3)
  })
})
