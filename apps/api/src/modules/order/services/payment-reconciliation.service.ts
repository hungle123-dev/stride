import { forEachIsolated } from '../../../shared/infra/for-each-isolated.ts'
import {
  gatewayCircuit,
  paymentGateway,
  type GatewayCircuit,
  type LookupAnswer,
  type PaymentGateway,
} from '../../payment/index.ts'
import { expiredRecheckWindows } from '../models/payment.ts'
import {
  claimPaymentCheck,
  findPaymentsToReconcile,
  type PaymentToReconcile,
} from '../repositories/payment.repository.ts'
import { settlePayment } from './payment.service.ts'

/** FR-PAY-06: IPN thường tới trong vài giây; quá chừng này mà còn chờ thì tự hỏi VNPay. */
const STALE_AFTER_MS = 5 * 60_000
const BATCH_SIZE = 50
/** Ngắn hơn chu kỳ 1 phút của job: lượt sau vẫn hỏi được, worker chạy cùng lúc thì không. */
const CLAIM_MS = 30_000

export interface ReconcileReport {
  checked: number
  settled: number
  /** Phản hồi sai chữ ký, của giao dịch khác hay lệch số tiền: bỏ qua, cần người xem */
  rejected: number
  /** Không gọi được VNPay: lần sau thử lại */
  unreachable: number
}

/**
 * Đối soát (FR-PAY-06, ADR-0013): hỏi cổng về các giao dịch còn chờ quá 5 phút và các
 * giao dịch đã hết hạn trong 24 giờ, áp dụng kết quả như một thông báo của cổng. Cổng hỏng liên
 * tiếp thì ngắt mạch, không hỏi tiếp.
 */
export async function reconcilePendingPayments(
  now: Date,
  gateway: PaymentGateway = paymentGateway,
  circuit: GatewayCircuit = gatewayCircuit,
): Promise<ReconcileReport> {
  const due = await findPaymentsToReconcile(
    {
      createdBefore: new Date(now.getTime() - STALE_AFTER_MS),
      expired: expiredRecheckWindows(now),
    },
    BATCH_SIZE,
  )
  const report = { checked: 0, settled: 0, rejected: 0, unreachable: 0 }
  const notSince = new Date(now.getTime() - CLAIM_MS)
  await forEachIsolated(due, async (payment) => {
    // Xét trước khi ghi lượt: giao dịch chưa được hỏi thì không được tính là đã hỏi
    if (circuit.isOpen(now)) return
    // Ghi lượt trước khi hỏi: giao dịch lỗi cũng phải nhường chỗ cho giao dịch khác
    if (!(await claimPaymentCheck({ id: payment.id, at: now, notSince }))) return
    report.checked++
    const outcome = await reconcileOne(payment, now, gateway)
    circuit.record(outcome !== 'unreachable', now)
    if (outcome !== 'unchanged') report[outcome]++
  })
  return report
}

async function reconcileOne(
  payment: PaymentToReconcile,
  now: Date,
  gateway: PaymentGateway,
): Promise<'settled' | 'rejected' | 'unreachable' | 'unchanged'> {
  let answer: LookupAnswer
  try {
    answer = await gateway.lookup({
      paymentId: payment.id,
      orderCode: payment.order.code,
      paymentCreatedAt: payment.createdAt,
      now,
    })
  } catch {
    return 'unreachable'
  }
  if (answer.kind === 'rejected') return 'rejected'
  if (answer.kind === 'unsettled') return 'unchanged'
  const outcome = await settlePayment(payment.id, answer.result)
  // BR-16: lệch số tiền cũng cần người xem, như phản hồi không tin được
  if (outcome === 'amount_mismatch') return 'rejected'
  return outcome === 'recorded' ? 'settled' : 'unchanged'
}
