import type { OrderStatus } from './order-status.ts'

export type PaymentMethod = 'COD' | 'ONLINE'
export type PaymentStatus = 'UNPAID' | 'PAID'
export type PaymentTransactionStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED'
/** Kết quả cổng báo cho một giao dịch. */
export type GatewayOutcome = 'SUCCEEDED' | 'FAILED'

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

/**
 * SRS mục 3.2: giao dịch đang chờ nhận mọi kết quả; giao dịch đã hết hạn chỉ nhận "thành công"
 * (tiền về trễ, BR-17). Mọi chuyển khác bị bỏ qua, nên cổng gửi lại hay gửi sai thứ tự không
 * làm sai trạng thái.
 */
export function canSettle(from: PaymentTransactionStatus, outcome: GatewayOutcome): boolean {
  return from === 'PENDING' || (from === 'EXPIRED' && outcome === 'SUCCEEDED')
}

const MINUTE = 60_000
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
