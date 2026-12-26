import type { OrderStatus } from './order-status.ts'
import type { ReturnStatus } from './return.ts'

/** Đơn đổi trạng thái; `reason` là lý do huỷ khi có. */
export interface StatusChangedPayload {
  from: OrderStatus
  to: OrderStatus
  reason: string | null
}

/** Yêu cầu đổi trả của đơn vừa được gửi hay đổi trạng thái. */
export interface ReturnUpdatedPayload {
  status: ReturnStatus
  refundAmount: number
  note: string | null
}

/**
 * Sự kiện của đơn ghi vào outbox cùng transaction với thay đổi (FR-NTF-01). Chỉ mang điều vừa
 * xảy ra; phần còn lại (dòng hàng, tổng tiền) là bản chụp không đổi (BR-11), nên worker đọc
 * lại từ đơn lúc gửi email.
 */
export type OrderEvent =
  | { type: 'ORDER_PLACED'; orderId: string; payload: Record<string, never> }
  | { type: 'ORDER_STATUS_CHANGED'; orderId: string; payload: StatusChangedPayload }
  | { type: 'PAYMENT_SUCCEEDED'; orderId: string; payload: Record<string, never> }
  | { type: 'PAYMENT_REFUNDED'; orderId: string; payload: { amount: number } }
  | { type: 'RETURN_UPDATED'; orderId: string; payload: ReturnUpdatedPayload }

/** Sự kiện đã lưu. `id` cũng là jobId trong hàng đợi (ADR-0011). */
export type StoredOrderEvent = OrderEvent & { id: string }
