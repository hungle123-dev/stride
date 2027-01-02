import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { PaymentState, RecheckWindow } from '../models/payment.ts'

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

export interface PaymentForSettlement extends PaymentState {
  id: string
  orderId: string
  amount: number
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
    SELECT id, order_id AS "orderId", amount, status::text AS status, suspect_at AS "suspectAt"
    FROM payments
    WHERE id = ${id}::uuid
    FOR NO KEY UPDATE
  `
  return rows[0] ?? null
}

export async function updatePaymentSettled(
  settlement: { id: string; status: 'SUCCEEDED' | 'FAILED'; gatewayTransactionNo: string | null },
  db: Db = prisma,
): Promise<void> {
  const { id, ...data } = settlement
  await db.payment.update({ where: { id }, data })
}

/** Giao dịch bị cổng nghi ngờ mà chưa có kết quả cuối: tiền có thể đã bị trừ. */
export const UNRESOLVED_SUSPECT = {
  suspectAt: { not: null },
  status: { in: ['PENDING' as const, 'EXPIRED' as const] },
}

/** Giữ nguyên trạng thái, chỉ đánh dấu cho nhân viên kiểm ở cổng. */
export async function markPaymentSuspect(id: string, at: Date, db: Db = prisma): Promise<void> {
  await db.payment.update({ where: { id }, data: { suspectAt: at } })
}

export async function hasSuspectPayment(orderId: string, db: Db = prisma): Promise<boolean> {
  const count = await db.payment.count({ where: { orderId, ...UNRESOLVED_SUSPECT } })
  return count > 0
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

export interface PaymentToCheck {
  id: string
  createdAt: Date
  order: { code: string }
}

const CHECK_SELECT = { id: true, createdAt: true, order: { select: { code: true } } } as const

/** Giao dịch chưa có kết quả của đơn: đang chờ, hay đã hết hạn mà tiền vẫn có thể về. */
export async function findOpenPayments(
  orderId: string,
  db: Db = prisma,
): Promise<PaymentToCheck[]> {
  return db.payment.findMany({
    where: { orderId, status: { in: ['PENDING', 'EXPIRED'] } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: CHECK_SELECT,
  })
}

interface ReconcileWindow {
  createdBefore: Date
  /** Giao dịch đang chờ: chỉ hỏi lại khi lần trước đã qua mốc này */
  checkedBefore: Date
  expired: RecheckWindow[]
  /** Đơn chưa trả đặt trước mốc này sắp quá hạn: để việc huỷ đơn hỏi */
  ordersPlacedFrom: Date
}

/**
 * Giao dịch cần hỏi VNPay (FR-PAY-06), tạo trước `createdBefore`: đang chờ, hoặc đã hết hạn và
 * tới lượt theo `expired`. Lâu chưa hỏi nhất đi trước, để giao dịch không bao giờ có kết quả
 * không chiếm hết lượt.
 */
export async function findPaymentsToReconcile(
  { createdBefore, checkedBefore, expired, ordersPlacedFrom }: ReconcileWindow,
  limit: number,
  db: Db = prisma,
): Promise<PaymentToCheck[]> {
  const turn = (before: Date) => [{ lastCheckedAt: null }, { lastCheckedAt: { lte: before } }]
  const dueExpired = expired.map((window) => ({
    status: 'EXPIRED' as const,
    createdAt: { gt: window.createdAfter, lte: window.createdUpTo },
    OR: turn(window.checkedBefore),
  }))
  return db.payment.findMany({
    where: {
      createdAt: { lt: createdBefore },
      OR: [{ status: 'PENDING', OR: turn(checkedBefore) }, ...dueExpired],
      AND: [
        {
          OR: [
            // Đơn bị nghi không tự huỷ, nên vẫn phải hỏi ở đây
            { suspectAt: { not: null } },
            { order: { status: { not: 'PENDING' } } },
            { order: { paymentStatus: 'PAID' } },
            { order: { createdAt: { gte: ordersPlacedFrom } } },
          ],
        },
      ],
    },
    orderBy: [
      { lastCheckedAt: { sort: 'asc', nulls: 'first' } },
      { createdAt: 'asc' },
      { id: 'asc' },
    ],
    take: limit,
    select: CHECK_SELECT,
  })
}

/**
 * Giành lượt hỏi VNPay cho một giao dịch: true nếu chưa ai hỏi sau `notSince`. Điều kiện nằm
 * trong câu UPDATE, nên hai worker cùng chạy thì chỉ một bên được hỏi.
 */
export async function claimPaymentCheck(
  { id, at, notSince }: { id: string; at: Date; notSince: Date },
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.payment.updateMany({
    where: { id, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lte: notSince } }] },
    data: { lastCheckedAt: at },
  })
  return count === 1
}

export interface ChargeRow {
  id: string
  amount: number
  gatewayTransactionNo: string | null
  createdAt: Date
  refundedAt: Date | null
}

export const CHARGE_SELECT = {
  id: true,
  amount: true,
  gatewayTransactionNo: true,
  createdAt: true,
  refundedAt: true,
} as const

/** Giao dịch đã thu được tiền của đơn, cũ trước. */
export async function findCharges(orderId: string, db: Db = prisma): Promise<ChargeRow[]> {
  return db.payment.findMany({
    where: { orderId, status: 'SUCCEEDED' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: CHARGE_SELECT,
  })
}

export async function markPaymentRefunded(
  { id, at, byUserId }: { id: string; at: Date; byUserId: string },
  db: Db = prisma,
): Promise<void> {
  await db.payment.update({ where: { id }, data: { refundedAt: at, refundedById: byUserId } })
}

/**
 * Đơn đang giữ từ hai khoản thu trở lên: khách bị trừ tiền hai lần. Viết SQL với trạng thái là
 * hằng: Prisma gửi nó thành tham số ép sang enum, PostgreSQL không tính trước được nên bỏ qua index
 * một phần `payments_held_idx`.
 */
export async function findDoubleChargedOrderIds(db: Db = prisma): Promise<string[]> {
  const rows = await db.$queryRaw<{ orderId: string }[]>`
    SELECT order_id AS "orderId" FROM payments
    WHERE status = 'SUCCEEDED' AND refunded_at IS NULL
    GROUP BY order_id HAVING count(*) > 1`
  return rows.map((row) => row.orderId)
}
