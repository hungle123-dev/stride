import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface NewRefund {
  orderId: string
  paymentId: string | null
  returnId?: string
  amount: number
  createdById: string
  createdAt: Date
}

export async function insertRefund(data: NewRefund, db: Db = prisma): Promise<void> {
  await db.refund.create({ data })
}

/** Số tiền của đơn: phải trả, đã thu qua cổng và đã hoàn. */
export async function findRefundBalance(orderId: string, db: Db = prisma) {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      total: true,
      payments: { where: { status: 'SUCCEEDED' }, select: { amount: true } },
      refunds: { select: { amount: true } },
    },
  })
  const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0)
  return { total: order.total, charged: sum(order.payments), refunded: sum(order.refunds) }
}
