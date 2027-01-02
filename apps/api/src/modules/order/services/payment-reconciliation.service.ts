import { PAYMENT_TTL_MS } from '../../../config.ts'
import { forEachIsolated } from '../../../shared/infra/for-each-isolated.ts'
import { paymentGateway, type PaymentGateway } from '../../payment/index.ts'
import { expiredRecheckWindows, LOOKUP_INTERVAL_MS } from '../models/payment.ts'
import { findPaymentsToReconcile } from '../repositories/payment.repository.ts'
import { checkPayment } from './payment-check.service.ts'

/** FR-PAY-06: IPN thường tới trong vài giây; quá chừng này mà còn chờ thì tự hỏi VNPay. */
const STALE_AFTER_MS = 5 * 60_000
const BATCH_SIZE = 50

export interface ReconcileReport {
  checked: number
  settled: number
  /** Phản hồi sai chữ ký, của giao dịch khác, lệch số tiền hay lỗi cấu hình: cần người xem */
  rejected: number
  /** Không gọi được VNPay: lần sau thử lại */
  unreachable: number
}

/**
 * Đối soát (FR-PAY-06, ADR-0013): hỏi cổng về các giao dịch còn chờ quá 5 phút và các giao dịch đã
 * hết hạn trong 24 giờ. Đơn chưa trả còn dưới 5 phút là tới hạn thì để việc huỷ đơn hỏi
 * (`payment-expiry`): VNPay không cho hỏi lại trong 5 phút, hỏi ở đây thì lúc huỷ không hỏi được.
 */
export async function reconcilePendingPayments(
  now: Date,
  gateway: PaymentGateway = paymentGateway,
): Promise<ReconcileReport> {
  const ago = (ms: number) => new Date(now.getTime() - ms)
  const due = await findPaymentsToReconcile(
    {
      createdBefore: ago(STALE_AFTER_MS),
      checkedBefore: ago(LOOKUP_INTERVAL_MS),
      expired: expiredRecheckWindows(now),
      ordersPlacedFrom: ago(PAYMENT_TTL_MS - LOOKUP_INTERVAL_MS),
    },
    BATCH_SIZE,
  )
  const report = { checked: 0, settled: 0, rejected: 0, unreachable: 0 }
  await forEachIsolated(due, async (payment) => {
    const check = await checkPayment(payment, now, gateway)
    if (check === 'circuit_open' || check === 'busy') return
    report.checked++
    if (check === 'settled') report.settled++
    if (check === 'rejected') report.rejected++
    if (check === 'unavailable') report.unreachable++
  })
  return report
}
