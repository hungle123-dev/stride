import { refundableIds } from '../models/refund.ts'
import { findOrderForTransition } from '../repositories/order-admin.repository.ts'
import { lockOrder } from '../repositories/order.repository.ts'
import { findCharges, markPaymentRefunded } from '../repositories/payment.repository.ts'
import { runInTransaction } from '../repositories/transaction.repository.ts'
import { AppError, notFound } from '../utils/app-error.ts'
import { getAdminOrder, type AdminOrderDetail } from './order-admin.service.ts'

export interface RefundRequest {
  code: string
  paymentId: string
  userId: string
  now: Date
}

/**
 * BR-27: nhân viên đã hoàn tay ở cổng VNPay thì ghi nhận ở đây; không gọi cổng. Khoá đơn trước
 * khi đọc, nên hai lần bấm cùng lúc chỉ ghi được một lần.
 */
export async function recordRefund(request: RefundRequest): Promise<AdminOrderDetail> {
  const { code, paymentId, userId, now } = request
  await runInTransaction(async (tx) => {
    const found = await findOrderForTransition(code, tx)
    if (found === null) throw notFound('đơn hàng')
    await lockOrder(found.id, tx)
    const { status } = (await findOrderForTransition(code, tx)) ?? found
    const charges = await findCharges(found.id, tx)
    if (!charges.some((charge) => charge.id === paymentId)) throw notFound('giao dịch đã thu')
    if (!refundableIds(status, charges).has(paymentId)) throw new AppError('REFUND_NOT_ALLOWED')
    await markPaymentRefunded({ id: paymentId, at: now, byUserId: userId }, tx)
  })
  return getAdminOrder(code)
}
