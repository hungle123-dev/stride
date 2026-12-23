import type { GatewayOutcome, PaymentTransactionStatus } from '../models/payment.ts'
import { prisma } from '../utils/prisma.ts'
import type { Db } from './transaction.repository.ts'

/** Giao dịch mới ở trạng thái PENDING (FR-PAY-01). */
export async function insertPayment(
  payment: { orderId: string; amount: number },
  db: Db = prisma,
): Promise<{ id: string }> {
  return db.payment.create({ data: payment, select: { id: true } })
}

/** Giao dịch đang chờ của đơn; tối đa một (`payments_one_pending_per_order`). */
export async function findPendingPayment(
  orderId: string,
  db: Db = prisma,
): Promise<{ id: string; amount: number; createdAt: Date } | null> {
  return db.payment.findFirst({
    where: { orderId, status: 'PENDING' },
    select: { id: true, amount: true, createdAt: true },
  })
}

export interface PaymentForSettlement {
  id: string
  orderId: string
  amount: number
  status: PaymentTransactionStatus
}

/**
 * Khoá giao dịch tới hết transaction, sau khi đã khoá đơn của nó. IPN trùng tới cùng lúc thì
 * lần sau chờ lần trước xong rồi mới đọc, nên thấy trạng thái đã đổi (FR-PAY-03).
 */
export async function lockPaymentForSettlement(
  id: string,
  db: Db = prisma,
): Promise<PaymentForSettlement | null> {
  const rows = await db.$queryRaw<PaymentForSettlement[]>`
    SELECT id, order_id AS "orderId", amount, status::text AS status
    FROM payments
    WHERE id = ${id}::uuid
    FOR UPDATE
  `
  return rows[0] ?? null
}

export async function updatePaymentSettled(
  settlement: { id: string; status: GatewayOutcome; gatewayTransactionNo: string | null },
  db: Db = prisma,
): Promise<void> {
  const { id, ...data } = settlement
  await db.payment.update({ where: { id }, data })
}

/** Đơn của giao dịch, chưa khoá gì: để khoá đơn trước giao dịch (04-database mục 3.6). */
export async function findPaymentOrderId(id: string, db: Db = prisma): Promise<string | null> {
  const payment = await db.payment.findUnique({ where: { id }, select: { orderId: true } })
  return payment?.orderId ?? null
}

/** SRS mục 3.2: giao dịch đang chờ của đơn hết hạn cùng đơn. */
export async function expirePendingPayments(orderId: string, db: Db = prisma): Promise<void> {
  await db.payment.updateMany({
    where: { orderId, status: 'PENDING' },
    data: { status: 'EXPIRED' },
  })
}

export interface StalePayment {
  id: string
  createdAt: Date
  order: { code: string }
}

/** Giao dịch còn chờ, tạo trước `createdBefore`: IPN có thể đã mất (FR-PAY-06). */
export async function findStalePendingPayments(
  createdBefore: Date,
  limit: number,
  db: Db = prisma,
): Promise<StalePayment[]> {
  return db.payment.findMany({
    where: { status: 'PENDING', createdAt: { lt: createdBefore } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true, createdAt: true, order: { select: { code: true } } },
  })
}
