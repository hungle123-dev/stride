import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import { refundableIds } from '../models/refund.ts'
import { lockOrderForUpdate } from '../repositories/order.repository.ts'
import { findCharges, markPaymentRefunded } from '../repositories/payment.repository.ts'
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
  return runInTransaction(async (tx) => {
    const order = await lockOrderForUpdate({ code }, tx)
    if (order === null) throw notFound('đơn hàng')
    const charges = await findCharges(order.id, tx)
    const charge = charges.find(({ id }) => id === paymentId)
    if (charge === undefined) throw notFound('giao dịch đã thu')
    if (!refundableIds(order.status, charges).has(paymentId))
      throw new AppError('REFUND_NOT_ALLOWED')
    await markPaymentRefunded({ id: paymentId, at: now, byUserId: userId }, tx)
    const after = { paymentId, amount: charge.amount }
    const log = { actorId: userId, targetId: order.id, targetLabel: code, after }
    await recordAudit({ ...log, action: 'order.refund' }, tx)
    return getAdminOrder(code, tx)
  })
}
