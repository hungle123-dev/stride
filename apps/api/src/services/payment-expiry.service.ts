import { canTransition } from '../models/order-status.ts'
import { awaitsPayment } from '../models/payment.ts'
import {
  findOrderForTransition,
  findOverdueOnlineOrderIds,
} from '../repositories/order.repository.ts'
import { expirePendingPayments, lockPendingPayments } from '../repositories/payment.repository.ts'
import { runInTransaction, type Db } from '../repositories/transaction.repository.ts'
import { PAYMENT_TTL_MS } from './order-placement.service.ts'
import { applyTransition } from './order-transition.service.ts'

/** Số đơn huỷ tối đa mỗi lần chạy; còn nữa thì lần sau (một phút sau) làm tiếp. */
const BATCH_SIZE = 100
export const EXPIRY_REASON = 'Quá hạn thanh toán'

/**
 * Huỷ đơn online chưa trả quá `PAYMENT_TTL` (BR-14, FR-PAY-07): trả kho, ghi lịch sử, email
 * huỷ qua outbox như khi khách huỷ. Mỗi đơn một transaction, để một đơn lỗi không giữ lại cả lô.
 */
export async function expireOverdueOrders(now: Date): Promise<number> {
  const ids = await findOverdueOnlineOrderIds(new Date(now.getTime() - PAYMENT_TTL_MS), BATCH_SIZE)
  let expired = 0
  for (const id of ids) {
    if (await runInTransaction((tx) => expireOrder(tx, id, now))) expired++
  }
  return expired
}

async function expireOrder(tx: Db, orderId: string, now: Date): Promise<boolean> {
  // Khoá giao dịch trước: IPN đang ghi nhận tiền thì đợi nó xong rồi mới đọc đơn
  await lockPendingPayments(orderId, tx)
  const order = await findOrderForTransition(orderId, tx)
  if (order === null || !awaitsPayment(order)) return false
  if (!canTransition(order.status, 'CANCELLED', 'SYSTEM')) return false
  const transition = { order, to: 'CANCELLED' as const, userId: null, reason: EXPIRY_REASON, now }
  // false khi worker khác, khách, hay IPN đã đổi đơn sau lúc đọc: không huỷ trùng, không trả kho hai lần
  if (!(await applyTransition(transition, tx))) return false
  await expirePendingPayments(orderId, tx)
  return true
}
