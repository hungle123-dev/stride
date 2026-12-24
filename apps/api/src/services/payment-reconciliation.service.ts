import { randomUUID } from 'node:crypto'
import { config } from '../config.ts'
import { expiredRecheckWindows } from '../models/payment.ts'
import {
  querydrResult,
  vnpayQuerydrRequest,
  vnpayQuerydrResponseValid,
  vnpayTxnRef,
} from '../models/vnpay.ts'
import {
  findPaymentsToReconcile,
  markPaymentChecked,
  type PaymentToReconcile,
} from '../repositories/payment.repository.ts'
import { forEachIsolated } from '../utils/for-each-isolated.ts'
import { postVnpayApi, serverIpv4 } from '../utils/vnpay-api.ts'
import { VNPAY_MERCHANT } from './payment-link.service.ts'
import { settlePayment } from './payment.service.ts'

export type QueryVnpay = (body: Record<string, string>) => Promise<Record<string, string>>

/** FR-PAY-06: IPN thường tới trong vài giây; quá chừng này mà còn chờ thì tự hỏi VNPay. */
const STALE_AFTER_MS = 5 * 60_000
const BATCH_SIZE = 50

export interface ReconcileReport {
  checked: number
  settled: number
  /** Phản hồi sai chữ ký hoặc của giao dịch khác: bỏ qua, cần người xem */
  rejected: number
  /** Không gọi được VNPay: lần sau thử lại */
  unreachable: number
}

/**
 * Đối soát (FR-PAY-06, ADR-0013): tra cứu bằng `querydr` các giao dịch còn chờ quá 5 phút và các
 * giao dịch đã hết hạn trong 24 giờ, áp dụng kết quả như một IPN. `query` truyền vào được để
 * test không gọi VNPay.
 */
export async function reconcilePendingPayments(
  now: Date,
  query: QueryVnpay = (body) => postVnpayApi(config.VNPAY_API_URL, body),
): Promise<ReconcileReport> {
  const due = await findPaymentsToReconcile(
    {
      createdBefore: new Date(now.getTime() - STALE_AFTER_MS),
      expired: expiredRecheckWindows(now),
    },
    BATCH_SIZE,
  )
  const report = { checked: due.length, settled: 0, rejected: 0, unreachable: 0 }
  await forEachIsolated(due, async (payment) => {
    // Ghi lượt trước khi hỏi: giao dịch lỗi cũng phải nhường chỗ cho giao dịch khác
    await markPaymentChecked(payment.id, now)
    const outcome = await reconcileOne(payment, now, query)
    if (outcome !== 'unchanged') report[outcome]++
  })
  return report
}

async function reconcileOne(
  payment: PaymentToReconcile,
  now: Date,
  query: QueryVnpay,
): Promise<'settled' | 'rejected' | 'unreachable' | 'unchanged'> {
  const input = {
    paymentId: payment.id,
    orderCode: payment.order.code,
    paymentCreatedAt: payment.createdAt,
    requestId: randomUUID().replaceAll('-', ''),
    now,
    serverIp: serverIpv4(),
  }
  let response: Record<string, string>
  try {
    response = await query(vnpayQuerydrRequest(input, VNPAY_MERCHANT))
  } catch {
    return 'unreachable'
  }
  // BR-15: chỉ kết quả VNPay ký mới được đổi trạng thái thanh toán
  if (!vnpayQuerydrResponseValid(response, vnpayTxnRef(payment.id), VNPAY_MERCHANT.hashSecret))
    return 'rejected'
  const result = querydrResult(response)
  if (result === null) return 'unchanged'
  return (await settlePayment(payment.id, result)) === '00' ? 'settled' : 'unchanged'
}
