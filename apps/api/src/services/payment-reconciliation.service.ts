import { randomUUID } from 'node:crypto'
import { config } from '../config.ts'
import {
  querydrResult,
  vnpayQuerydrRequest,
  vnpayQuerydrResponseValid,
  vnpayTxnRef,
} from '../models/payment.ts'
import { findStalePendingPayments, type StalePayment } from '../repositories/payment.repository.ts'
import { postVnpayApi, serverIpv4 } from '../utils/vnpay-api.ts'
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
 * Đối soát (FR-PAY-06, ADR-0013): tra cứu các giao dịch còn chờ quá 5 phút bằng `querydr`, áp
 * dụng kết quả như một IPN. `query` truyền vào được để test không gọi VNPay.
 */
export async function reconcilePendingPayments(
  now: Date,
  query: QueryVnpay = (body) => postVnpayApi(config.VNPAY_API_URL, body),
): Promise<ReconcileReport> {
  const stale = await findStalePendingPayments(new Date(now.getTime() - STALE_AFTER_MS), BATCH_SIZE)
  const report = { checked: stale.length, settled: 0, rejected: 0, unreachable: 0 }
  for (const payment of stale) {
    const outcome = await reconcileOne(payment, now, query)
    if (outcome !== 'unchanged') report[outcome]++
  }
  return report
}

async function reconcileOne(
  payment: StalePayment,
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
    response = await query(vnpayQuerydrRequest(input, merchant()))
  } catch {
    return 'unreachable'
  }
  // BR-15: chỉ kết quả VNPay ký mới được đổi trạng thái thanh toán
  if (!vnpayQuerydrResponseValid(response, vnpayTxnRef(payment.id), config.VNPAY_HASH_SECRET))
    return 'rejected'
  const result = querydrResult(response)
  if (result === null) return 'unchanged'
  return (await settlePayment(payment.id, result)) === '00' ? 'settled' : 'unchanged'
}

function merchant() {
  return { tmnCode: config.VNPAY_TMN_CODE, hashSecret: config.VNPAY_HASH_SECRET }
}
