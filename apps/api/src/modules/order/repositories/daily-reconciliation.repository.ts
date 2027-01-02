import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { Mismatch, PaymentToCompare } from '../models/daily-reconciliation.ts'

const toDate = (day: string) => new Date(`${day}T00:00:00Z`)

/** Kết quả đối soát của một ngày Việt Nam (`YYYY-MM-DD`). */
export interface Reconciliation {
  day: string
  /** Số giao dịch đã so với cổng */
  checked: number
  /** false: chưa hỏi được cổng hết các giao dịch của ngày, số `checked` chưa đủ */
  gatewayChecked: boolean
  mismatches: Mismatch[]
}

export async function findReconciliations(
  limit: number,
  db: Db = prisma,
): Promise<Reconciliation[]> {
  const rows = await db.paymentReconciliation.findMany({ orderBy: { day: 'desc' }, take: limit })
  return rows.map(({ day, checked, gatewayChecked, mismatches }) => ({
    day: day.toISOString().slice(0, 10),
    checked,
    gatewayChecked,
    // Cột JSON chỉ do `upsertReconciliation` ghi
    mismatches: mismatches as unknown as Mismatch[],
  }))
}

export async function upsertReconciliation(
  { day, mismatches, ...result }: Reconciliation,
  db: Db = prisma,
): Promise<void> {
  const data = { ...result, mismatches: mismatches.map((row) => ({ ...row })) }
  const where = { day: toDate(day) }
  await db.paymentReconciliation.upsert({ where, create: { ...where, ...data }, update: data })
}

interface TimeRange {
  gte: Date
  lt: Date
}

export interface PaymentOfDay extends PaymentToCompare {
  id: string
  createdAt: Date
  order: { code: string }
}

export async function findPaymentsCreated(
  range: TimeRange,
  db: Db = prisma,
): Promise<PaymentOfDay[]> {
  const rows = await db.payment.findMany({
    where: { createdAt: range },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      amount: true,
      status: true,
      suspectAt: true,
      createdAt: true,
      order: { select: { code: true, refunds: { take: 1, select: { id: true } } } },
    },
  })
  return rows.map(({ order, ...row }) => ({
    ...row,
    order: { code: order.code },
    refunded: order.refunds.length > 0,
  }))
}

/** Đơn online ghi đã trả mà không có giao dịch thành công nào. */
export async function findPaidWithoutCharge(range: TimeRange, db: Db = prisma): Promise<string[]> {
  const rows = await db.order.findMany({
    where: {
      createdAt: range,
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      payments: { none: { status: 'SUCCEEDED' } },
    },
    select: { code: true },
  })
  return rows.map((row) => row.code)
}

/** Đơn có lần hoàn trong khoảng mà tổng hoàn vượt số đã thu; đơn COD thì số đã thu là tổng đơn. */
export async function findOverRefunded({ gte, lt }: TimeRange, db: Db = prisma): Promise<string[]> {
  const rows = await db.$queryRaw<{ code: string }[]>`
    SELECT o.code FROM orders o
    WHERE o.id IN (SELECT order_id FROM refunds WHERE created_at >= ${gte} AND created_at < ${lt})
      AND (SELECT sum(amount) FROM refunds WHERE order_id = o.id) >
        coalesce(
          (SELECT sum(amount) FROM payments WHERE order_id = o.id AND status = 'SUCCEEDED'),
          o.total)`
  return rows.map((row) => row.code)
}
