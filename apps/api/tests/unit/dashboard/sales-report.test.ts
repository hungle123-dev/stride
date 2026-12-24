import { describe, expect, it } from 'vitest'
import { salesReport } from '../../../src/modules/dashboard/models/sales-report.ts'

const day = (date: string, revenue: number) => ({ date, revenue, orders: 1 })

describe('salesReport', () => {
  it('FR-ADM-08: separates placed orders from deliveries across year boundaries', () => {
    const report = salesReport([], '2027-01-01', 7, [
      { date: '2027-01-01', placed: 3 },
      { date: '2026-12-25', placed: 2 },
    ])
    expect(report.placedOrders).toEqual({ total: 3, previous: 2, changePercent: 50 })
    expect(report.revenue.total).toBe(0)
    expect(report.series[6]).toMatchObject({ placed: 3, previousPlaced: 2 })
  })
  it('FR-ADM-08: pairs each day with the same day of the previous period', () => {
    const report = salesReport(
      [day('2026-12-24', 300), day('2026-12-17', 200), day('2026-12-10', 999)],
      '2026-12-24',
      7,
    )

    expect(report).toMatchObject({ from: '2026-12-18', to: '2026-12-24' })
    expect(report.series).toHaveLength(7)
    expect(report.series[6]).toEqual({
      date: '2026-12-24',
      revenue: 300,
      orders: 1,
      placed: 0,
      previousPlaced: 0,
      previousRevenue: 200,
      previousOrders: 1,
    })
    expect(report.revenue).toEqual({ total: 300, previous: 200, changePercent: 50 })
  })

  it('FR-ADM-08: has no percentage when the previous period sold nothing (BR-25)', () => {
    const report = salesReport([day('2026-12-24', 300)], '2026-12-24', 7)

    expect(report.revenue.changePercent).toBeNull()
    expect(report.deliveredOrders.changePercent).toBeNull()
  })
})
