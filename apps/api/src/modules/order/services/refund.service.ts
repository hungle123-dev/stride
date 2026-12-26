import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import { refundableIds } from '../models/refund.ts'
import { lockOrder } from '../repositories/order.repository.ts'
import { findCharges, markPaymentRefunded } from '../repositories/payment.repository.ts'
import { getAdminOrder, type AdminOrderDetail } from './order-admin.service.ts'

export interface RefundRequest {
  code: string
  paymentId: string
  actorId: string
  now: Date
}

/**
 * BR-27: nhân viên đã hoàn tay ở cổng VNPay thì ghi nhận ở đây; không gọi cổng. Khoá đơn trước
 * khi đọc, nên hai lần bấm cùng lúc chỉ ghi được một lần.
 */
export async function recordRefund(request: RefundRequest): Promise<AdminOrderDetail> {
  const { code, paymentId, actorId, now } = request
  return runInTransaction(async (tx) => {
    const order = await lockOrder({ code }, tx)
    if (order === null) throw notFound('đơn hàng')
    const charges = await findCharges(order.id, tx)
    const charge = charges.find(({ id }) => id === paymentId)
    if (charge === undefined) throw notFound('giao dịch đã thu')
    if (!refundableIds(order.status, charges).has(paymentId))
      throw new AppError('REFUND_NOT_ALLOWED')
    await markPaymentRefunded({ id: paymentId, at: now, byUserId: actorId }, tx)
    const payload = { amount: charge.amount }
    await insertOutboxEvent({ type: 'PAYMENT_REFUNDED', orderId: order.id, payload }, tx)
    const after = { paymentId, amount: charge.amount }
    const log = { actorId, targetId: order.id, targetLabel: code, after }
    await recordAudit({ ...log, action: 'order.refund' }, tx)
    return getAdminOrder(code, tx)
  })
}
