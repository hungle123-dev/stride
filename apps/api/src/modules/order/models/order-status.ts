export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'SHIPPING',
  'DELIVERED',
  'CANCELLED',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** Ai chuyển trạng thái: khách, nhân viên có quyền xử lý đơn, hay chính hệ thống (job nền). */
export type Actor = 'CUSTOMER' | 'STAFF' | 'SYSTEM'

/** SRS mục 3.1. Cặp không có trong bảng là chuyển không hợp lệ (INVALID_TRANSITION). */
const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, readonly Actor[]>>> = {
  PENDING: { CONFIRMED: ['STAFF'], CANCELLED: ['CUSTOMER', 'STAFF', 'SYSTEM'] },
  CONFIRMED: { SHIPPING: ['STAFF'], CANCELLED: ['STAFF'] },
  SHIPPING: { DELIVERED: ['STAFF'], CANCELLED: ['STAFF'] },
  DELIVERED: {},
  CANCELLED: {},
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: Actor): boolean {
  return TRANSITIONS[from][to]?.includes(actor) ?? false
}

/** FR-ADM-06: nhân viên huỷ đơn đã xác nhận phải ghi lý do. */
export function requiresReason(from: OrderStatus, to: OrderStatus): boolean {
  return from !== 'PENDING' && to === 'CANCELLED'
}

/** Trạng thái `actor` chuyển tới được từ `from`; web dựa vào đây để hiện nút, không chép bảng. */
export function allowedTransitions(from: OrderStatus, actor: Actor): OrderStatus[] {
  return ORDER_STATUSES.filter((to) => canTransition(from, to, actor))
}
