import { addDays } from '../../../shared/models/vietnam-day.ts'

export interface DailySales {
  date: string
  revenue: number
  orders: number
}

interface Comparison {
  total: number
  previous: number
  /** null khi kỳ trước bằng 0 hay âm (hoàn nhiều hơn bán): không có gì để so (BR-25) */
  changePercent: number | null
}

interface SalesPoint extends DailySales {
  previousRevenue: number
  placed: number
  previousPlaced: number
  previousOrders: number
}

export interface SalesReport {
  from: string
  to: string
  revenue: Comparison
  placedOrders: Comparison
  deliveredOrders: Comparison
  series: SalesPoint[]
}

function compare(total: number, previous: number): Comparison {
  const changePercent = previous <= 0 ? null : Math.round((total / previous - 1) * 100)
  return { total, previous, changePercent }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/**
 * `days` ngày tính tới `today`, mỗi ngày đặt cạnh ngày tương ứng của `days` ngày liền trước.
 * Ngày không giao đơn nào vẫn có điểm 0 để biểu đồ liền mạch.
 */
export function salesReport(
  sales: DailySales[],
  today: string,
  days: number,
  placements: { date: string; placed: number }[] = [],
): SalesReport {
  const placed = new Map(placements.map((row) => [row.date, row.placed]))
  const byDate = new Map(sales.map((day) => [day.date, day]))
  const series = Array.from({ length: days }, (_, index): SalesPoint => {
    const date = addDays(today, index - days + 1)
    const now = byDate.get(date)
    const before = byDate.get(addDays(date, -days))
    return {
      date,
      placed: placed.get(date) ?? 0,
      previousPlaced: placed.get(addDays(date, -days)) ?? 0,
      revenue: now?.revenue ?? 0,
      orders: now?.orders ?? 0,
      previousRevenue: before?.revenue ?? 0,
      previousOrders: before?.orders ?? 0,
    }
  })
  return {
    from: addDays(today, 1 - days),
    to: today,
    revenue: compare(
      sum(series.map((point) => point.revenue)),
      sum(series.map((point) => point.previousRevenue)),
    ),
    placedOrders: compare(
      sum(series.map((p) => p.placed)),
      sum(series.map((p) => p.previousPlaced)),
    ),
    deliveredOrders: compare(
      sum(series.map((point) => point.orders)),
      sum(series.map((point) => point.previousOrders)),
    ),
    series,
  }
}
