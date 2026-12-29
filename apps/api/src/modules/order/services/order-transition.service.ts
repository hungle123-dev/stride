import type { CarrierCode } from '../../../shared/models/carrier.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { incrementStock, markStockChanges, releaseReservedStock } from '../../catalog/index.ts'
import { bySkuId } from '../models/lock-order.ts'
import type { OrderStatus } from '../models/order-status.ts'
import {
  insertStatusHistory,
  updateOrderStatus,
  type OrderForTransition,
} from '../repositories/order.repository.ts'
import { expirePendingPayments } from '../repositories/payment.repository.ts'
import { releasePromoCodeUse } from '../repositories/promo-code.repository.ts'

export interface Transition {
  order: OrderForTransition
  to: OrderStatus
  /** null: hệ thống chuyển (BR-14) */
  actorId: string | null
  reason: string | null
  trackingCode?: string | undefined
  carrier?: CarrierCode | undefined
  /** Chỉ có nghĩa khi huỷ. false: hàng không về kho (giao thất bại mà mất hay hỏng) */
  restock?: boolean | undefined
  now: Date
}

/**
 * Bước chuyển trạng thái dùng chung cho khách huỷ đơn, nhân viên và việc nền. Người gọi chạy trong
 * transaction, đã **khoá đơn** (`lockOrder`) rồi mới kiểm theo SRS mục 3.1, nên không ai chen vào.
 * Đổi trạng thái,
 * huỷ thì trả kho (BR-09, trừ khi người gọi bảo không) và cho giao dịch đang chờ hết hạn, giao xong thì đánh dấu đã trả tiền (BR-12), ghi sự kiện cho email
 * (FR-NTF-01), tất cả cùng transaction.
 */
export async function applyTransition(transition: Transition, tx: Db): Promise<void> {
  const { order, to } = transition
  const change = {
    orderId: order.id,
    from: order.status,
    to,
    changedByUserId: transition.actorId,
    reason: transition.reason,
    cancelledAt: to === 'CANCELLED' ? transition.now : null,
    paid: to === 'DELIVERED',
    trackingCode: transition.trackingCode,
    carrier: transition.carrier,
  }
  await updateOrderStatus(change, tx)
  await insertStatusHistory(change, tx)
  await releaseHeldStock(transition, tx)
  if (to === 'CANCELLED') {
    if (transition.restock !== false) await returnStock(transition, tx)
    // BR-24: trả lượt mã, sau kho cho đúng thứ tự khoá đơn → SKU → mã
    if (order.promoCode !== null) await releasePromoCodeUse(order.promoCode, tx)
    // SRS mục 3.2: đơn huỷ thì giao dịch đang chờ hết hạn theo
    await expirePendingPayments(order.id, tx)
  }
  const payload = { from: order.status, to, reason: transition.reason }
  await insertOutboxEvent({ type: 'ORDER_STATUS_CHANGED', orderId: order.id, payload }, tx)
}

/** BR-31: đơn rời PENDING, CONFIRMED bằng cách xuất kho hay huỷ thì không còn giữ hàng. */
async function releaseHeldStock({ order, to }: Transition, tx: Db): Promise<void> {
  const held = order.status === 'PENDING' || order.status === 'CONFIRMED'
  if (!held || (to !== 'SHIPPING' && to !== 'CANCELLED')) return
  for (const item of order.items.toSorted(bySkuId)) {
    await releaseReservedStock(item.skuId, item.quantity, tx)
  }
}

/** Theo `sku_id` tăng dần, cùng thứ tự với lúc trừ kho, để không deadlock với đơn đang đặt. */
async function returnStock({ order, actorId }: Transition, tx: Db): Promise<void> {
  const change = { reason: 'ORDER_CANCELLED', orderId: order.id } as const
  await markStockChanges({ ...change, ...(actorId !== null && { actorId }) }, tx)
  const items = order.items.toSorted(bySkuId)
  for (const item of items) await incrementStock(item.skuId, item.quantity, tx)
}
