import type { OrderStatus } from './order-status.ts'

/** Một giao dịch đã thu được tiền. */
export interface Charge {
  id: string
  refundedAt: Date | null
}

/**
 * BR-17, BR-27: id các giao dịch đang chờ hoàn. Đơn huỷ thì mọi khoản đã thu đều phải trả; đơn
 * còn sống chỉ được giữ một khoản, nên khi thu trùng thì hoàn khoản nào cũng được.
 */
export function refundableIds(status: OrderStatus, charges: Charge[]): Set<string> {
  const held = charges.filter((charge) => charge.refundedAt === null)
  const owed = status === 'CANCELLED' || held.length > 1
  return new Set(owed ? held.map((charge) => charge.id) : [])
}
