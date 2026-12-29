import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { DailySalesRow } from './sales.repository.ts'

const toDate = (day: string) => new Date(`${day}T00:00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

/** Những ngày đã tổng hợp kể từ `since` (ngày Việt Nam, `YYYY-MM-DD`), theo thứ tự. */
export async function findStoredSales(since: string, db: Db = prisma): Promise<DailySalesRow[]> {
  const rows = await db.dailySales.findMany({
    where: { day: { gte: toDate(since) } },
    orderBy: { day: 'asc' },
  })
  return rows.map(({ day, revenue, orders }) => ({
    date: toDay(day),
    revenue: Number(revenue),
    orders,
  }))
}

export async function findLastStoredDay(db: Db = prisma): Promise<string | null> {
  const row = await db.dailySales.findFirst({ orderBy: { day: 'desc' }, select: { day: true } })
  return row === null ? null : toDay(row.day)
}

/** Lúc giao của đơn đầu tiên: chưa tổng hợp ngày nào thì bắt đầu từ đây. */
export async function findFirstDeliveryTime(db: Db = prisma): Promise<Date | null> {
  const { _min } = await db.order.aggregate({ _min: { deliveredAt: true } })
  return _min.deliveredAt
}

/** Hai worker cùng tổng hợp thì dòng của người tới sau bị bỏ qua. */
export async function insertDailySales(days: DailySalesRow[], db: Db = prisma): Promise<void> {
  const data = days.map(({ date, ...day }) => ({ day: toDate(date), ...day }))
  await db.dailySales.createMany({ data, skipDuplicates: true })
}
