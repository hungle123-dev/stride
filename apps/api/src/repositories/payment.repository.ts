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
