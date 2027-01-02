import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import type { GatewayResult, SettleOutcome } from '../../payment/index.ts'
import { nextPaymentStatus } from '../models/payment.ts'
import { lockOrderById, updateOrderPaid } from '../repositories/order.repository.ts'
import {
  expirePendingPayments,
  findPaymentOrderId,
  lockPaymentForSettlement,
  markPaymentSuspect,
  updatePaymentSettled,
  type PaymentForSettlement,
} from '../repositories/payment.repository.ts'

// Nơi duy nhất đổi trạng thái giao dịch; luật chuyển nằm ở `nextPaymentStatus` (SRS mục 3.2).

/** Ghi nhận kết quả cổng cho một giao dịch, từ thông báo của cổng hay do mình hỏi (FR-PAY-04, 06). */
export function settlePayment(
  paymentId: string,
  result: GatewayResult,
  now: Date,
): Promise<SettleOutcome> {
  return runInTransaction(async (tx) => {
    // Khoá đơn trước, giao dịch sau, như mọi luồng khác (04-database mục 3.6)
    const orderId = await findPaymentOrderId(paymentId, tx)
    if (orderId === null) return 'unknown_payment'
    await lockOrderById(orderId, tx)
    const payment = await lockPaymentForSettlement(paymentId, tx)
    if (payment === null) return 'unknown_payment'
    // BR-16: thu khác số tiền của giao dịch thì không ghi nhận gì
    if (result.amount !== payment.amount) return 'amount_mismatch'
    return (await recordOutcome(tx, payment, { ...result, now })) ? 'recorded' : 'already_settled'
  })
}

/** Ghi kết quả khi đã khoá đơn và giao dịch. false: bảng chuyển không cho, không đổi gì. */
export async function recordOutcome(
  tx: Db,
  payment: PaymentForSettlement,
  { outcome, transactionNo, now }: Omit<GatewayResult, 'amount'> & { now: Date },
): Promise<boolean> {
  const { id, orderId } = payment
  if (nextPaymentStatus(payment, outcome) === null) return false
  if (outcome === 'SUSPECT') {
    await markPaymentSuspect(id, now, tx)
    return true
  }
  await updatePaymentSettled({ id, status: outcome, gatewayTransactionNo: transactionNo }, tx)
  if (outcome === 'FAILED') return true
  // SRS mục 3.2: tiền đã về thì giao dịch mở sau đó hết hạn, để khách không trả thêm lần nữa
  await closePendingPayments(orderId, tx)
  // BR-17: đơn đã huỷ vẫn ghi đã trả, để nhân viên thấy cần hoàn tiền. Email (FR-NTF-02) chỉ
  // gửi khi đơn vừa chuyển sang PAID, nên một đơn không bao giờ nhận hai email thanh toán
  if (await updateOrderPaid(orderId, tx))
    await insertOutboxEvent({ type: 'PAYMENT_SUCCEEDED', orderId, payload: {} }, tx)
  return true
}

/** Giao dịch đang chờ của đơn hết hạn (sự kiện `EXPIRE`); người gọi đã khoá đơn. */
export function closePendingPayments(orderId: string, tx: Db): Promise<void> {
  return expirePendingPayments(orderId, tx)
}
