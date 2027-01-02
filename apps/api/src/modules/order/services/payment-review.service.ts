import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import type { PaymentReviewInput } from '../http/order-admin.schema.ts'
import { lockOrder } from '../repositories/order.repository.ts'
import { lockPaymentForSettlement } from '../repositories/payment.repository.ts'
import { getAdminOrder, type AdminOrderDetail } from './order-admin.service.ts'
import { recordOutcome } from './payment.service.ts'

interface PaymentReview {
  code: string
  paymentId: string
  input: PaymentReviewInput
  actorId: string
  now: Date
}

/**
 * FR-PAY-09: nhân viên đã kiểm khoản bị nghi ở trang của cổng rồi ghi kết quả. Đây là ngoại lệ duy
 * nhất của BR-15, nên chỉ nhận giao dịch đang bị nghi và luôn ghi nhật ký. Không thu thì đơn hết bị
 * giữ: quá hạn thì việc nền huỷ như đơn thường.
 */
export async function reviewSuspectPayment(review: PaymentReview): Promise<AdminOrderDetail> {
  const { code, paymentId, input, actorId, now } = review
  return runInTransaction(async (tx) => {
    const order = await lockOrder({ code }, tx)
    if (order === null) throw notFound('đơn hàng')
    const payment = await lockPaymentForSettlement(paymentId, tx)
    if (payment === null || payment.orderId !== order.id) throw notFound('giao dịch')
    const outcome = input.charged ? 'SUCCEEDED' : 'FAILED'
    const transactionNo = input.charged ? input.transactionNo : null
    const suspected = payment.suspectAt !== null
    if (!suspected || !(await recordOutcome(tx, payment, { outcome, transactionNo, now }))) {
      throw new AppError('INVALID_TRANSITION', {
        detail: 'Giao dịch này đã có kết quả, không còn chờ kiểm.',
      })
    }
    const after = { paymentId, amount: payment.amount, outcome, transactionNo }
    const log = { actorId, targetId: order.id, targetLabel: code, after }
    await recordAudit({ ...log, action: 'order.payment_review' }, tx)
    return getAdminOrder(code, tx)
  })
}
