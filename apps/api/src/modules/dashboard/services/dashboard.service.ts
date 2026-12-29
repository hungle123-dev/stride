import { addDays, vietnamDay, vietnamDayRange } from '../../../shared/models/vietnam-day.ts'
import { countLowStock, LOW_STOCK_MAX } from '../../catalog/index.ts'
import { countOrderQueue } from '../../order/index.ts'
import { countReviewsCreatedSince } from '../../review/index.ts'
import { salesReport, type SalesReport } from '../models/sales-report.ts'
import {
  findBestSellers,
  findDailyPlacements,
  findDailySales,
  type BestSellerRow,
} from '../repositories/sales.repository.ts'

const BEST_SELLERS = 4

export interface Dashboard extends SalesReport {
  days: number
  /** Việc đang chờ nhân viên, không phụ thuộc kỳ đang xem */
  queue: {
    pendingOrders: number
    needsRefund: number
    openReturns: number
    outOfStock: number
    lowStock: number
    newReviews: number
  }
  bestSellers: BestSellerRow[]
}

const startOf = (day: string) => vietnamDayRange(day).gte!

/** FR-ADM-08: doanh thu `days` ngày so với kỳ trước, hàng bán chạy và việc cần làm. */
export async function getDashboard(days: number, now: Date): Promise<Dashboard> {
  const today = vietnamDay(now)
  const since = startOf(addDays(today, 1 - 2 * days))
  const [sales, placements, bestSellers, orders, outOfStock, lowStock, newReviews] =
    await Promise.all([
      findDailySales(since),
      findDailyPlacements(since),
      findBestSellers(startOf(addDays(today, 1 - days)), BEST_SELLERS),
      countOrderQueue(),
      countLowStock(0),
      countLowStock(LOW_STOCK_MAX),
      countReviewsCreatedSince(startOf(today)),
    ])
  return {
    days,
    ...salesReport(sales, today, days, placements),
    queue: { ...orders, outOfStock, lowStock, newReviews },
    bestSellers,
  }
}
