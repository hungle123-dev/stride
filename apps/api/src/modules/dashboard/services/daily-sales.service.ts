import { addDays, vietnamDay, vietnamDayRange } from '../../../shared/models/vietnam-day.ts'
import {
  findFirstDeliveryTime,
  findLastStoredDay,
  findStoredSales,
  insertDailySales,
} from '../repositories/daily-sales.repository.ts'
import { findDailySales, type DailySalesRow } from '../repositories/sales.repository.ts'

/**
 * Chờ qua nửa đêm chừng này mới chốt ngày hôm trước: transaction giao đơn bắt đầu lúc 23:59 mà
 * commit sau đó vẫn mang ngày cũ.
 */
const CLOSING_DELAY_MS = 10 * 60_000

const startOf = (day: string) => vietnamDayRange(day).gte!

/** Doanh số từng ngày kể từ `since`: ngày đã chốt đọc từ bảng, phần còn lại tính trực tiếp. */
export async function findSalesSince(since: string): Promise<DailySalesRow[]> {
  const stored = await findStoredSales(since)
  // Bảng liền ngày, nên không có dòng nào từ `since` nghĩa là chưa chốt ngày nào trong khoảng
  const last = stored.at(-1)?.date
  const live = await findDailySales(startOf(last === undefined ? since : addDays(last, 1)))
  return [...stored, ...live]
}

/**
 * Chốt mọi ngày đã qua mà chưa có trong bảng, kể cả ngày không bán được gì. Số của ngày đã qua
 * không đổi (BR-25: hoàn tiền tính vào ngày hoàn), nên chốt một lần là xong. Trả số ngày vừa chốt.
 */
export async function closeSalesDays(now: Date): Promise<number> {
  const today = vietnamDay(new Date(now.getTime() - CLOSING_DELAY_MS))
  const last = await findLastStoredDay()
  const firstDelivery = last === null ? await findFirstDeliveryTime() : null
  if (last === null && firstDelivery === null) return 0
  const from = last === null ? vietnamDay(firstDelivery!) : addDays(last, 1)
  if (from >= today) return 0

  // Cùng câu với phần tính trực tiếp, nên hai cách không lệch công thức
  const sales = await findDailySales(startOf(from), startOf(today))
  const byDate = new Map(sales.map((day) => [day.date, day]))
  const days: DailySalesRow[] = []
  for (let date = from; date < today; date = addDays(date, 1)) {
    days.push(byDate.get(date) ?? { date, revenue: 0, orders: 0 })
  }
  await insertDailySales(days)
  return days.length
}
