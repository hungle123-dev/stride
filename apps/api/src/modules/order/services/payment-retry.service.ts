import { PAYMENT_TTL_MS } from '../../../config.ts'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { PAY_RATE_LIMIT } from '../../../shared/models/rate-limit.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { canRetryPayment } from '../models/payment.ts'
import {
  findOwnedOrderPaymentState,
  lockOrderPaymentState,
} from '../repositories/order.repository.ts'
import {
  expirePendingPayments,
  hasSuspectPayment,
  insertPayment,
} from '../repositories/payment.repository.ts'
import { withPaymentUrl, type OrderWithPaymentUrl } from './payment-link.service.ts'

export interface RetryPaymentRequest {
  userId: string
  code: string
  now: Date
  clientIp: string | null
}

/**
 * Thanh toán lại (FR-PAY-05): giao dịch đang chờ thành EXPIRED, mở giao dịch mới cùng số tiền.
 * Khoá đơn trước khi đụng tới giao dịch, như IPN và job quá hạn (04-database mục 3.6).
 */
export async function retryPayment(request: RetryPaymentRequest): Promise<OrderWithPaymentUrl> {
  await guardAttempt(`pay:${request.userId}`, request.now, PAY_RATE_LIMIT)
  return runInTransaction(async (tx) => {
    const found = await findOwnedOrderPaymentState(request.userId, request.code, tx)
    if (found === null) throw notFound('đơn hàng')
    // Đọc lại sau khi khoá: IPN hay job quá hạn có thể vừa đổi đơn
    const order = await lockOrderPaymentState(found.id, tx)
    if (!canRetryPayment(order, request.now, PAYMENT_TTL_MS)) {
      throw new AppError('PAYMENT_NOT_ALLOWED', {
        detail: 'Chỉ thanh toán lại được đơn online chưa trả, đang chờ xác nhận và còn hạn.',
      })
    }
    // Trả thêm lần nữa khi lần trước có thể đã trừ tiền là trả hai lần
    if (await hasSuspectPayment(order.id, tx)) {
      throw new AppError('PAYMENT_NOT_ALLOWED', {
        detail: 'VNPay đang kiểm tra lần trả trước của đơn này. Hãy liên hệ cửa hàng.',
      })
    }
    await expirePendingPayments(order.id, tx)
    await insertPayment({ orderId: order.id, amount: order.total }, tx)
    return withPaymentUrl(order.id, request, tx)
  })
}
