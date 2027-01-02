import { PAYMENT_LOOKUP_GRACE_MS, PAYMENT_TTL_MS } from '../../../config.ts'
import { forEachIsolated } from '../../../shared/infra/for-each-isolated.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import { paymentGateway, type PaymentGateway } from '../../payment/index.ts'
import { canTransition } from '../models/order-status.ts'
import { awaitsPayment } from '../models/payment.ts'
import {
  findOverdueOnlineOrders,
  lockOrder,
  type OverdueOrder,
} from '../repositories/order.repository.ts'
import { findOpenPayments, hasSuspectPayment } from '../repositories/payment.repository.ts'
import { applyTransition } from './order-transition.service.ts'
import { checkPayment, type PaymentCheck } from './payment-check.service.ts'

/** Số đơn huỷ tối đa mỗi lần chạy; còn nữa thì lần sau (một phút sau) làm tiếp. */
const BATCH_SIZE = 500
const EXPIRY_REASON = 'Quá hạn thanh toán'

/**
 * Đơn online quá `PAYMENT_TTL` mà chưa trả (BR-14, FR-PAY-07): hỏi cổng lần cuối, ghi kết quả, rồi
 * mới huỷ, trả kho, ghi lịch sử và gửi email. Mỗi đơn một transaction, để một đơn lỗi không giữ
 * lại cả lô.
 */
export async function expireOverdueOrders(
  now: Date,
  gateway: PaymentGateway = paymentGateway,
): Promise<number> {
  const overdue = await findOverdueOnlineOrders(
    new Date(now.getTime() - PAYMENT_TTL_MS),
    BATCH_SIZE,
  )
  let expired = 0
  await forEachIsolated(overdue, async (order) => {
    if (!(await readyToCancel(order, now, gateway))) return
    if (await runInTransaction((tx) => expireOrder(tx, order.id, now))) expired++
  })
  return expired
}

/** Cổng không trả lời được thì giữ đơn thêm `PAYMENT_LOOKUP_GRACE`, để không huỷ đơn vừa trả tiền. */
const NO_ANSWER = new Set<PaymentCheck>(['circuit_open', 'unavailable', 'rejected'])

async function readyToCancel(
  order: OverdueOrder,
  now: Date,
  gateway: PaymentGateway,
): Promise<boolean> {
  const checks: PaymentCheck[] = []
  for (const payment of await findOpenPayments(order.id)) {
    checks.push(await checkPayment(payment, now, gateway))
  }
  if (checks.includes('busy')) return false
  if (!checks.some((check) => NO_ANSWER.has(check))) return true
  return now.getTime() >= order.createdAt.getTime() + PAYMENT_TTL_MS + PAYMENT_LOOKUP_GRACE_MS
}

async function expireOrder(tx: Db, orderId: string, now: Date): Promise<boolean> {
  // Lần hỏi trên hay IPN đang ghi nhận tiền thì đợi nó xong, rồi thấy đơn đã trả hay bị nghi
  const order = await lockOrder({ id: orderId }, tx)
  if (order === null || !awaitsPayment(order)) return false
  if (await hasSuspectPayment(orderId, tx)) return false
  if (!canTransition(order.status, 'CANCELLED', 'SYSTEM')) return false
  const transition = { order, to: 'CANCELLED' as const, actorId: null, reason: EXPIRY_REASON, now }
  await applyTransition(transition, tx)
  return true
}
