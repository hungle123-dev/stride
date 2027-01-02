import type { GatewayOutcome } from '../../payment/index.ts'
import type { OrderStatus } from './order-status.ts'

export type PaymentMethod = 'COD' | 'ONLINE'
export type PaymentStatus = 'UNPAID' | 'PAID'
export type PaymentTransactionStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED'

/** Phần của đơn mà các luật thanh toán cần. */
export interface PayableOrder {
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  createdAt: Date
}

/** BR-18: đơn ONLINE chỉ được xác nhận khi đã trả; đơn COD trả khi nhận hàng (BR-12). */
export function awaitsPayment(
  order: Pick<PayableOrder, 'paymentMethod' | 'paymentStatus'>,
): boolean {
  return order.paymentMethod === 'ONLINE' && order.paymentStatus !== 'PAID'
}

/** Hạn trả của đơn online còn chờ trả (BR-14), để web đếm ngược; đơn khác không có hạn. */
export function paymentDueAt(order: PayableOrder, ttlMs: number): Date | null {
  if (order.status !== 'PENDING' || !awaitsPayment(order)) return null
  return new Date(order.createdAt.getTime() + ttlMs)
}

/**
 * FR-PAY-05: chỉ thanh toán lại được đơn online còn chờ, chưa trả và còn hạn (BR-14); đơn quá hạn
 * sắp bị job huỷ, mở giao dịch mới chỉ làm khách trả tiền cho một đơn sẽ huỷ.
 */
export function canRetryPayment(order: PayableOrder, now: Date, ttlMs: number): boolean {
  const inTime = now.getTime() < order.createdAt.getTime() + ttlMs
  return order.status === 'PENDING' && awaitsPayment(order) && inTime
}

/** Cổng báo kết quả, hoặc `EXPIRE`: đơn huỷ, đơn đã trả bằng giao dịch khác, khách mở giao dịch mới. */
export type PaymentEvent = GatewayOutcome | 'EXPIRE'

/**
 * SRS mục 3.2: việc xảy ra → trạng thái mới; không có trong bảng thì bỏ qua, nên cổng gửi lại hay
 * gửi sai thứ tự không làm sai gì. Giao dịch đã hết hạn vẫn nhận tiền về trễ (BR-17). Bị nghi thì
 * trạng thái đứng yên, chỉ thêm dấu `suspectAt`.
 */
const TRANSITIONS: Record<
  PaymentTransactionStatus,
  Partial<Record<PaymentEvent, PaymentTransactionStatus>>
> = {
  PENDING: { SUCCEEDED: 'SUCCEEDED', FAILED: 'FAILED', SUSPECT: 'PENDING', EXPIRE: 'EXPIRED' },
  EXPIRED: { SUCCEEDED: 'SUCCEEDED', SUSPECT: 'EXPIRED' },
  SUCCEEDED: {},
  FAILED: {},
}

export interface PaymentState {
  status: PaymentTransactionStatus
  suspectAt: Date | null
}

/** Trạng thái sau `event`; null là không đổi gì. */
export function nextPaymentStatus(
  { status, suspectAt }: PaymentState,
  event: PaymentEvent,
): PaymentTransactionStatus | null {
  if (suspectAt !== null) {
    // Báo nghi lần nữa không thêm thông tin; báo thất bại là hết nghi, kể cả khi đã hết hạn
    if (event === 'SUSPECT') return null
    if (event === 'FAILED' && status === 'EXPIRED') return 'FAILED'
  }
  return TRANSITIONS[status][event] ?? null
}

const MINUTE = 60_000
/** VNPay không cho hỏi lại cùng một giao dịch trong 5 phút (mã 94). */
export const LOOKUP_INTERVAL_MS = 5 * MINUTE

/** Giao dịch hết hạn: trẻ hơn `maxAge` thì hỏi lại VNPay mỗi `every`; quá mốc cuối thì thôi. */
const EXPIRED_RECHECKS = [
  { maxAge: 30 * MINUTE, every: 5 * MINUTE },
  { maxAge: 2 * 60 * MINUTE, every: 15 * MINUTE },
  { maxAge: 24 * 60 * MINUTE, every: 60 * MINUTE },
]

export interface RecheckWindow {
  createdAfter: Date
  createdUpTo: Date
  checkedBefore: Date
}

/**
 * FR-PAY-06: khách có thể đã trả mà IPN mất, rồi đơn quá hạn làm giao dịch `EXPIRED`. Vẫn hỏi
 * trong 24 giờ đầu, thưa dần để không hỏi VNPay dồn dập.
 */
export function expiredRecheckWindows(now: Date): RecheckWindow[] {
  const ago = (ms: number) => new Date(now.getTime() - ms)
  return EXPIRED_RECHECKS.map(({ maxAge, every }, index) => ({
    createdAfter: ago(maxAge),
    createdUpTo: ago(EXPIRED_RECHECKS[index - 1]?.maxAge ?? 0),
    checkedBefore: ago(every),
  }))
}
