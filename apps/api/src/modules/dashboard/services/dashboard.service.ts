import { addDays, vietnamDay, vietnamDayRange } from '../../../shared/models/vietnam-day.ts'
import { countLowStock, LOW_STOCK_MAX } from '../../catalog/index.ts'
import { countOrderQueue } from '../../order/index.ts'
import { countReviewsCreatedSince } from '../../review/index.ts'
import { salesReport, type SalesReport } from '../models/sales-report.ts'
import {
  findBestSellers,
  findDailyPlacements,
  type BestSellerRow,
} from '../repositories/sales.repository.ts'
import { findSalesSince } from './daily-sales.service.ts'

const BEST_SELLERS = 4

export interface Dashboard extends SalesReport {
  days: number
  /** Việc đang chờ nhân viên, không phụ thuộc kỳ đang xem */
  queue: {
    pendingOrders: number
    needsRefund: number
    underReview: number
    openReturns: number
    outOfStock: number
    lowStock: number
    newReviews: number
  }
  bestSellers: BestSellerRow[]
}

const startOf = (day: string) => vietnamDayRange(day).gte!

/**
 * FR-ADM-08: doanh thu `days` ngày so với kỳ trước, hàng bán chạy và việc cần làm. Ba chuỗi chạy
 * song song, trong mỗi chuỗi lần lượt: trang này không chiếm quá 3 kết nối của pool, khách đặt
 * hàng không phải chờ sau nhân viên.
 */
export async function getDashboard(days: number, now: Date): Promise<Dashboard> {
  const today = vietnamDay(now)
  const [money, orders, stock] = await Promise.all([
    readSales(today, days),
    countOrderQueue(),
    countStockAndReviews(today),
  ])
  return {
    days,
    ...salesReport(money.sales, today, days, money.placements),
    queue: { ...orders, ...stock },
    bestSellers: money.bestSellers,
  }
}

async function readSales(today: string, days: number) {
  const sinceDay = addDays(today, 1 - 2 * days)
  const sales = await findSalesSince(sinceDay)
  const placements = await findDailyPlacements(startOf(sinceDay))
  const bestSellers = await findBestSellers(startOf(addDays(today, 1 - days)), BEST_SELLERS)
  return { sales, placements, bestSellers }
}

async function countStockAndReviews(today: string) {
  const outOfStock = await countLowStock(0)
  const lowStock = await countLowStock(LOW_STOCK_MAX)
  const newReviews = await countReviewsCreatedSince(startOf(today))
  return { outOfStock, lowStock, newReviews }
}
