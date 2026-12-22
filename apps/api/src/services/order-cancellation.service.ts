import { bySkuId } from '../models/lock-order.ts'
import { canTransition } from '../models/order-status.ts'
import {
  changeOrderStatus,
  findOwnedOrderForTransition,
  restock,
  type OrderForTransition,
} from '../repositories/order.repository.ts'
import { runInTransaction, type Db } from '../repositories/transaction.repository.ts'
import { AppError } from '../utils/app-error.ts'
import { getOrderDetail, type OrderDetail } from './order.service.ts'

export interface CancelOrderRequest {
  userId: string
  code: string
  reason: string | null
  now: Date
}

/**
 * Khách huỷ đơn của mình khi còn PENDING (BR-08, FR-ORD-10). Đổi trạng thái, trả kho và ghi
 * lịch sử nằm trong một transaction (BR-09). Không khoá theo khách mà dựa vào điều kiện
 * `status` và `version` trong câu UPDATE: hai lần huỷ cùng lúc (hay khách huỷ đúng lúc nhân
 * viên xác nhận) thì chỉ một bên đổi được, nên kho chỉ được trả một lần.
 */
export function cancelMyOrder(request: CancelOrderRequest): Promise<OrderDetail> {
  return runInTransaction(async (tx) => {
    const order = await findOwnedOrderForTransition(request.userId, request.code, tx)
    if (order === null) {
      throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy đơn hàng.' })
    }
    if (!canTransition(order.status, 'CANCELLED', 'CUSTOMER')) throw notCancellable(order)
    const changed = await changeOrderStatus(
      {
        orderId: order.id,
        from: order.status,
        to: 'CANCELLED',
        version: order.version,
        changedByUserId: request.userId,
        reason: request.reason,
        cancelledAt: request.now,
      },
      tx,
    )
    // Bị yêu cầu khác đổi trước: lúc này đơn không còn PENDING nữa.
    if (!changed) throw notCancellable(order)
    await returnStock(order, tx)
    return getOrderDetail(order.id, tx)
  })
}

/** Theo `sku_id` tăng dần, cùng thứ tự với lúc trừ kho, để không deadlock với đơn đang đặt. */
async function returnStock(order: OrderForTransition, tx: Db): Promise<void> {
  const items = [...order.items].sort(bySkuId)
  for (const item of items) await restock(item.skuId, item.quantity, tx)
}

function notCancellable(order: OrderForTransition): AppError {
  return new AppError('INVALID_TRANSITION', 409, {
    detail: 'Chỉ huỷ được đơn đang chờ xác nhận.',
    errors: [{ from: order.status, to: 'CANCELLED' }],
  })
}
