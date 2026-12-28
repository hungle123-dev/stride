import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import type { GatewayResult, SettleOutcome } from '../../payment/index.ts'
import { canSettle } from '../models/payment.ts'
import { lockOrderById, updateOrderPaid } from '../repositories/order.repository.ts'
import {
  expirePendingPayments,
  findPaymentOrderId,
  lockPaymentForSettlement,
  markPaymentSuspect,
  updatePaymentSettled,
} from '../repositories/payment.repository.ts'

/** Ghi nhận kết quả cổng cho một giao dịch, từ thông báo của cổng hay từ đối soát (FR-PAY-04, 06). */
export function settlePayment(paymentId: string, result: GatewayResult): Promise<SettleOutcome> {
  return runInTransaction((tx) => settle(tx, paymentId, result))
}

async function settle(tx: Db, paymentId: string, result: GatewayResult): Promise<SettleOutcome> {
  // Khoá đơn trước, giao dịch sau, như mọi luồng khác (04-database mục 3.6)
  const lockedOrderId = await findPaymentOrderId(paymentId, tx)
  if (lockedOrderId === null) return 'unknown_payment'
  await lockOrderById(lockedOrderId, tx)
  const payment = await lockPaymentForSettlement(paymentId, tx)
  if (payment === null) return 'unknown_payment'
  // BR-16: thu khác số tiền của giao dịch thì không ghi nhận gì
  if (result.amount !== payment.amount) return 'amount_mismatch'
  const { outcome, transactionNo: gatewayTransactionNo } = result
  if (outcome === 'SUSPECT') {
    if (payment.status !== 'PENDING' && payment.status !== 'EXPIRED') return 'already_settled'
    await markPaymentSuspect(paymentId, new Date(), tx)
    return 'recorded'
  }
  // Trùng hoặc sai thứ tự (SRS mục 3.2): bỏ qua, cổng được báo là đã xử lý và thôi gửi lại
  if (!canSettle(payment.status, outcome)) return 'already_settled'
  await updatePaymentSettled({ id: paymentId, status: outcome, gatewayTransactionNo }, tx)
  // BR-17: đơn đã huỷ vẫn ghi đã trả, để nhân viên thấy cần hoàn tiền. Email (FR-NTF-02) chỉ
  // gửi khi đơn vừa chuyển sang PAID, nên một đơn không bao giờ nhận hai email thanh toán
  const orderId = payment.orderId
  // SRS mục 3.2: tiền đã về thì giao dịch mở sau đó hết hạn, để khách không trả thêm lần nữa
  if (outcome === 'SUCCEEDED') await expirePendingPayments(orderId, tx)
  if (outcome === 'SUCCEEDED' && (await updateOrderPaid(orderId, tx)))
    await insertOutboxEvent({ type: 'PAYMENT_SUCCEEDED', orderId, payload: {} }, tx)
  return 'recorded'
}
