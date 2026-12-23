import { config } from '../config.ts'
import { toMoney } from '../models/money.ts'
import {
  canSettle,
  paymentIdFromTxnRef,
  vnpayAmount,
  vnpayOutcome,
  vnpaySignatureValid,
  type VnpayIpnCode,
} from '../models/payment.ts'
import { updateOrderPaid } from '../repositories/order.repository.ts'
import { insertOutboxEvent } from '../repositories/outbox.repository.ts'
import {
  lockPaymentForSettlement,
  updatePaymentSettled,
} from '../repositories/payment.repository.ts'
import { runInTransaction, type Db } from '../repositories/transaction.repository.ts'

export interface IpnResult {
  code: VnpayIpnCode
  /** Giao dịch IPN nhắc tới, khi đọc được; để log. */
  paymentId: string | null
}

/**
 * Nhận IPN của VNPay (FR-PAY-02 → 04, ADR-0013). Chỉ IPN có chữ ký đúng mới được đổi trạng
 * thái thanh toán (BR-15); trang quay về của khách không bao giờ đi qua đây.
 */
export async function handleVnpayIpn(params: Record<string, string>): Promise<IpnResult> {
  if (!vnpaySignatureValid(params, config.VNPAY_HASH_SECRET)) return { code: '97', paymentId: null }
  const paymentId = paymentIdFromTxnRef(params['vnp_TxnRef'] ?? '')
  if (paymentId === null) return { code: '01', paymentId }
  const code = await runInTransaction((tx) => settle(tx, paymentId, params))
  return { code, paymentId }
}

async function settle(
  tx: Db,
  paymentId: string,
  params: Record<string, string>,
): Promise<VnpayIpnCode> {
  // Khoá giao dịch trước, đơn sau; job huỷ đơn quá hạn (PAY-04) cũng khoá theo thứ tự này
  const payment = await lockPaymentForSettlement(paymentId, tx)
  if (payment === null) return '01'
  // BR-16: thu khác số tiền của giao dịch thì không ghi nhận gì
  if (params['vnp_Amount'] !== vnpayAmount(toMoney(payment.amount))) return '04'
  const outcome = vnpayOutcome(params)
  // Trùng hoặc sai thứ tự (SRS mục 3.2): bỏ qua, VNPay nhận 02 và thôi gửi lại
  if (!canSettle(payment.status, outcome)) return '02'
  const gatewayTransactionNo = params['vnp_TransactionNo'] ?? null
  await updatePaymentSettled({ id: paymentId, status: outcome, gatewayTransactionNo }, tx)
  // BR-17: đơn đã huỷ vẫn ghi đã trả, để nhân viên thấy cần hoàn tiền. Email (FR-NTF-02) chỉ
  // gửi khi đơn vừa chuyển sang PAID, nên một đơn không bao giờ nhận hai email thanh toán
  const orderId = payment.orderId
  if (outcome === 'SUCCEEDED' && (await updateOrderPaid(orderId, tx)))
    await insertOutboxEvent({ type: 'PAYMENT_SUCCEEDED', orderId, payload: {} }, tx)
  return '00'
}
