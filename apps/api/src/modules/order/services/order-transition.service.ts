import type { CarrierCode } from '../../../shared/models/carrier.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { incrementStock } from '../../catalog/index.ts'
import { bySkuId } from '../models/lock-order.ts'
import type { OrderStatus } from '../models/order-status.ts'
import {
  insertStatusHistory,
  updateOrderStatusIfVersion,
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
 * Bước chuyển trạng thái dùng chung cho khách huỷ đơn và nhân viên xử lý đơn. Người gọi đã kiểm
 * tra quyền theo SRS mục 3.1 và chạy trong transaction. Đổi trạng thái theo `version` đã đọc,
 * huỷ thì trả kho (BR-09, trừ khi người gọi bảo không) và cho giao dịch đang chờ hết hạn, giao xong thì đánh dấu đã trả tiền (BR-12), ghi sự kiện cho email
 * (FR-NTF-01), tất cả cùng transaction.
 * false khi yêu cầu khác đã đổi đơn trước (FR-ADM-07): không sửa gì, kho không bị trả hai lần.
 */
export async function applyTransition(transition: Transition, tx: Db): Promise<boolean> {
  const { order, to } = transition
  const change = {
    orderId: order.id,
    from: order.status,
    to,
    version: order.version,
    changedByUserId: transition.actorId,
    reason: transition.reason,
    cancelledAt: to === 'CANCELLED' ? transition.now : null,
    paid: to === 'DELIVERED',
    trackingCode: transition.trackingCode,
    carrier: transition.carrier,
  }
  const changed = await updateOrderStatusIfVersion(change, tx)
  if (!changed) return false
  await insertStatusHistory(change, tx)
  if (to === 'CANCELLED') {
    if (transition.restock !== false) await returnStock(order, tx)
    // BR-24: trả lượt mã, sau kho cho đúng thứ tự khoá đơn → SKU → mã
    if (order.promoCode !== null) await releasePromoCodeUse(order.promoCode, tx)
    // SRS mục 3.2: đơn huỷ thì giao dịch đang chờ hết hạn theo
    await expirePendingPayments(order.id, tx)
  }
  const payload = { from: order.status, to, reason: transition.reason }
  await insertOutboxEvent({ type: 'ORDER_STATUS_CHANGED', orderId: order.id, payload }, tx)
  return true
}

/** Theo `sku_id` tăng dần, cùng thứ tự với lúc trừ kho, để không deadlock với đơn đang đặt. */
async function returnStock(order: OrderForTransition, tx: Db): Promise<void> {
  const items = order.items.toSorted(bySkuId)
  for (const item of items) await incrementStock(item.skuId, item.quantity, tx)
}
