import type { LookupAnswer, PaymentGateway } from '../../payment/index.ts'
import { LOOKUP_INTERVAL_MS } from '../models/payment.ts'
import { claimPaymentCheck, type PaymentToCheck } from '../repositories/payment.repository.ts'
import { settlePayment } from './payment.service.ts'

/**
 * Kết quả một lần hỏi cổng về một giao dịch, sau khi đã ghi nhận:
 * - `settled`: vừa đổi trạng thái; `unchanged`: cổng trả lời được nhưng không có gì để đổi
 * - `busy`: vừa có lần hỏi khác trong 5 phút, để lượt sau
 * - `circuit_open`: đang ngắt mạch nên không hỏi; `unavailable`: hỏi mà không được
 * - `rejected`: trả lời không dùng được, cần người xem
 */
export type PaymentCheck =
  'settled' | 'unchanged' | 'busy' | 'circuit_open' | 'unavailable' | 'rejected'

const WITHOUT_RESULT: Record<Exclude<LookupAnswer['kind'], 'result'>, PaymentCheck> = {
  unpaid: 'unchanged',
  too_soon: 'busy',
  unavailable: 'unavailable',
  misconfigured: 'rejected',
  rejected: 'rejected',
  // Stride chưa biết là đã thu mà cổng đã hoàn: không tự đoán
  refunded: 'rejected',
}

/** Hỏi cổng rồi ghi nhận như một thông báo của cổng. Gọi mạng, nên không chạy trong transaction. */
export async function checkPayment(
  payment: PaymentToCheck,
  now: Date,
  gateway: PaymentGateway,
): Promise<PaymentCheck> {
  // Xét trước khi ghi lượt: giao dịch chưa được hỏi thì không được tính là đã hỏi
  if (!gateway.isAvailable(now)) return 'circuit_open'
  // Ghi lượt trước khi hỏi: giao dịch lỗi cũng phải nhường chỗ cho giao dịch khác
  const notSince = new Date(now.getTime() - LOOKUP_INTERVAL_MS)
  if (!(await claimPaymentCheck({ id: payment.id, at: now, notSince }))) return 'busy'
  const answer = await gateway.lookup({
    paymentId: payment.id,
    orderCode: payment.order.code,
    paymentCreatedAt: payment.createdAt,
    now,
  })
  if (answer.kind !== 'result') return WITHOUT_RESULT[answer.kind]
  const outcome = await settlePayment(payment.id, answer.result, now)
  // BR-16: lệch số tiền cũng cần người xem, như phản hồi không tin được
  if (outcome === 'amount_mismatch') return 'rejected'
  return outcome === 'recorded' ? 'settled' : 'unchanged'
}
