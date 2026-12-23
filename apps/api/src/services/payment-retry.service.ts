import { canRetryPayment } from '../models/payment.ts'
import {
  findOwnedOrderPaymentState,
  lockOrderPaymentState,
} from '../repositories/order.repository.ts'
import {
  expirePendingPayments,
  insertPayment,
  lockPendingPayments,
} from '../repositories/payment.repository.ts'
import { runInTransaction } from '../repositories/transaction.repository.ts'
import { AppError, notFound } from '../utils/app-error.ts'
import { PAYMENT_TTL_MS, withPaymentUrl, type PlacedOrder } from './order-placement.service.ts'

export interface RetryPaymentRequest {
  userId: string
  code: string
  now: Date
  clientIp: string | null
}

/**
 * Thanh toán lại (FR-PAY-05): giao dịch đang chờ thành EXPIRED, mở giao dịch mới cùng số tiền.
 * Khoá giao dịch rồi khoá đơn, cùng thứ tự với IPN và job quá hạn (04-database mục 3.6).
 */
export function retryPayment(
  request: RetryPaymentRequest,
): Promise<Pick<PlacedOrder, 'order' | 'paymentUrl'>> {
  return runInTransaction(async (tx) => {
    const found = await findOwnedOrderPaymentState(request.userId, request.code, tx)
    if (found === null) throw notFound('đơn hàng')
    await lockPendingPayments(found.id, tx)
    // Đọc lại sau khi khoá: IPN hay job quá hạn có thể vừa đổi đơn
    const order = await lockOrderPaymentState(found.id, tx)
    if (!canRetryPayment(order, request.now, PAYMENT_TTL_MS)) {
      throw new AppError('PAYMENT_NOT_ALLOWED', {
        detail: 'Chỉ thanh toán lại được đơn online chưa trả, đang chờ xác nhận và còn hạn.',
      })
    }
    await expirePendingPayments(order.id, tx)
    await insertPayment({ orderId: order.id, amount: order.total }, tx)
    return withPaymentUrl(order.id, request.clientIp, tx)
  })
}
