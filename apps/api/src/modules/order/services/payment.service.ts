import { config } from '../../../config.ts'
import { toMoney } from '../../../shared/models/money.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import {
  paymentIdFromTxnRef,
  vnpayAmount,
  vnpayOutcome,
  vnpaySignatureValid,
  type GatewayResult,
  type VnpayIpnCode,
} from '../../payment/index.ts'
import { canSettle } from '../models/payment.ts'
import { lockOrderById, updateOrderPaid } from '../repositories/order.repository.ts'
import {
  expirePendingPayments,
  findPaymentOrderId,
  lockPaymentForSettlement,
  updatePaymentSettled,
} from '../repositories/payment.repository.ts'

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
  const result = {
    vnpAmount: params['vnp_Amount'] ?? '',
    outcome: vnpayOutcome(params),
    transactionNo: params['vnp_TransactionNo'] ?? null,
  }
  return { code: await settlePayment(paymentId, result), paymentId }
}

/** Ghi nhận kết quả cổng cho một giao dịch, từ IPN hay từ đối soát (FR-PAY-04, 06). */
export function settlePayment(paymentId: string, result: GatewayResult): Promise<VnpayIpnCode> {
  return runInTransaction((tx) => settle(tx, paymentId, result))
}

async function settle(tx: Db, paymentId: string, result: GatewayResult): Promise<VnpayIpnCode> {
  // Khoá đơn trước, giao dịch sau, như mọi luồng khác (04-database mục 3.6)
  const lockedOrderId = await findPaymentOrderId(paymentId, tx)
  if (lockedOrderId === null) return '01'
  await lockOrderById(lockedOrderId, tx)
  const payment = await lockPaymentForSettlement(paymentId, tx)
  if (payment === null) return '01'
  // BR-16: thu khác số tiền của giao dịch thì không ghi nhận gì
  if (result.vnpAmount !== vnpayAmount(toMoney(payment.amount))) return '04'
  const { outcome, transactionNo: gatewayTransactionNo } = result
  // Trùng hoặc sai thứ tự (SRS mục 3.2): bỏ qua, VNPay nhận 02 và thôi gửi lại
  if (!canSettle(payment.status, outcome)) return '02'
  await updatePaymentSettled({ id: paymentId, status: outcome, gatewayTransactionNo }, tx)
  // BR-17: đơn đã huỷ vẫn ghi đã trả, để nhân viên thấy cần hoàn tiền. Email (FR-NTF-02) chỉ
  // gửi khi đơn vừa chuyển sang PAID, nên một đơn không bao giờ nhận hai email thanh toán
  const orderId = payment.orderId
  // SRS mục 3.2: tiền đã về thì giao dịch mở sau đó hết hạn, để khách không trả thêm lần nữa
  if (outcome === 'SUCCEEDED') await expirePendingPayments(orderId, tx)
  if (outcome === 'SUCCEEDED' && (await updateOrderPaid(orderId, tx)))
    await insertOutboxEvent({ type: 'PAYMENT_SUCCEEDED', orderId, payload: {} }, tx)
  return '00'
}
