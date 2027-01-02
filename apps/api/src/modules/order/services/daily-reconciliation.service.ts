import { addDays, vietnamDay, vietnamDayRange } from '../../../shared/models/vietnam-day.ts'
import { paymentGateway, type PaymentGateway } from '../../payment/index.ts'
import { comparePayment, type Mismatch } from '../models/daily-reconciliation.ts'
import { LOOKUP_INTERVAL_MS } from '../models/payment.ts'
import {
  findOverRefunded,
  findPaidWithoutCharge,
  findPaymentsCreated,
  findReconciliations,
  upsertReconciliation,
  type PaymentOfDay,
  type Reconciliation,
} from '../repositories/daily-reconciliation.repository.ts'
import { claimPaymentCheck } from '../repositories/payment.repository.ts'

/** Đơn đặt lúc 23:59 còn trả được tới 15 phút sau: chờ qua lúc đó mới xét ngày hôm trước. */
const CLOSING_DELAY_MS = 30 * 60_000
/** Worker tắt hay cổng hỏng thì làm bù trong chừng này ngày; lâu hơn thì để ngày đó "chưa kiểm". */
const CATCH_UP_DAYS = 3
const LISTED_DAYS = 30

export function listReconciliations(): Promise<Reconciliation[]> {
  return findReconciliations(LISTED_DAYS)
}

/**
 * Đối soát ngày (FR-PAY-08): so trọn một ngày trong database và với cổng, ghi dòng lệch để người
 * xem. Không tự sửa gì: tới đây mà còn lệch thì IPN, đối soát mỗi phút và luật của mình đều đã sót.
 * Trả số dòng lệch của ngày gần nhất.
 */
export async function reconcileDays(
  now: Date,
  gateway: PaymentGateway = paymentGateway,
): Promise<number> {
  const today = vietnamDay(new Date(now.getTime() - CLOSING_DELAY_MS))
  const stored = await findReconciliations(CATCH_UP_DAYS)
  const done = new Set(stored.filter((row) => row.gatewayChecked).map((row) => row.day))
  for (let back = CATCH_UP_DAYS; back > 0; back--) {
    const day = addDays(today, -back)
    if (!done.has(day)) await upsertReconciliation(await reconcileDay(day, now, gateway))
  }
  const [latest] = await findReconciliations(1)
  return latest?.mismatches.length ?? 0
}

async function reconcileDay(
  day: string,
  now: Date,
  gateway: PaymentGateway,
): Promise<Reconciliation> {
  const { gte, lt } = vietnamDayRange(day, day) as { gte: Date; lt: Date }
  const range = { gte, lt }
  const ofOrders = (kind: Mismatch['kind'], codes: string[]): Mismatch[] =>
    codes.map((orderCode) => ({ kind, orderCode, paymentId: null }))
  const mismatches = [
    ...ofOrders('PAID_WITHOUT_CHARGE', await findPaidWithoutCharge(range)),
    ...ofOrders('OVER_REFUNDED', await findOverRefunded(range)),
  ]
  const result: Reconciliation = { day, checked: 0, gatewayChecked: true, mismatches }
  for (const payment of await findPaymentsCreated(range)) {
    const kind = await compareWithGateway(payment, now, gateway)
    // Thiếu câu trả lời thì ngày đó chưa xong, lần chạy sau làm lại
    if (kind === 'later' || kind === 'no_answer') result.gatewayChecked = false
    // Cổng không trả lời thì hỏi các giao dịch sau cũng vậy
    if (kind === 'no_answer') break
    if (kind === 'later') continue
    result.checked++
    if (kind !== null)
      mismatches.push({ kind, orderCode: payment.order.code, paymentId: payment.id })
  }
  return result
}

async function compareWithGateway(payment: PaymentOfDay, now: Date, gateway: PaymentGateway) {
  if (!gateway.isAvailable(now)) return 'no_answer'
  const notSince = new Date(now.getTime() - LOOKUP_INTERVAL_MS)
  // Đối soát mỗi phút vừa hỏi; lần hỏi đó có thể không được trả lời nên không coi là đã khớp
  if (!(await claimPaymentCheck({ id: payment.id, at: now, notSince }))) return 'later'
  const answer = await gateway.lookup({
    paymentId: payment.id,
    orderCode: payment.order.code,
    paymentCreatedAt: payment.createdAt,
    now,
  })
  if (answer.kind === 'too_soon') return 'later'
  if (answer.kind === 'unavailable' || answer.kind === 'misconfigured') return 'no_answer'
  return comparePayment(payment, answer)
}
