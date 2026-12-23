import type { Role } from './role.ts'

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'SHIPPING',
  'DELIVERED',
  'CANCELLED',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** Ai yêu cầu chuyển: khách, hay nhân viên (vai trò ADMIN). */
/** Ai chuyển trạng thái: khách hay nhân viên, theo vai trò của người gọi. */
export type Actor = Role

/** SRS mục 3.1. Cặp không có trong bảng là chuyển không hợp lệ (INVALID_TRANSITION). */
const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, readonly Actor[]>>> = {
  PENDING: { CONFIRMED: ['ADMIN'], CANCELLED: ['CUSTOMER', 'ADMIN'] },
  CONFIRMED: { SHIPPING: ['ADMIN'], CANCELLED: ['ADMIN'] },
  SHIPPING: { DELIVERED: ['ADMIN'] },
  DELIVERED: {},
  CANCELLED: {},
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: Actor): boolean {
  return TRANSITIONS[from][to]?.includes(actor) ?? false
}

/** FR-ADM-06: nhân viên huỷ đơn đã xác nhận phải ghi lý do. */
export function requiresReason(from: OrderStatus, to: OrderStatus): boolean {
  return from === 'CONFIRMED' && to === 'CANCELLED'
}

/** Trạng thái cuối: không đi tiếp được nữa. */
export function isFinal(status: OrderStatus): boolean {
  return Object.keys(TRANSITIONS[status]).length === 0
}

/** Trạng thái `actor` chuyển tới được từ `from`; web dựa vào đây để hiện nút, không chép bảng. */
export function allowedTransitions(from: OrderStatus, actor: Actor): OrderStatus[] {
  return ORDER_STATUSES.filter((to) => canTransition(from, to, actor))
}
