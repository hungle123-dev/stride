import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import type { OrderDetail } from '../models/order-detail.ts'
import { canTransition } from '../models/order-status.ts'
import { lockOrder, type OrderForTransition } from '../repositories/order.repository.ts'
import { applyTransition } from './order-transition.service.ts'
import { getOrderDetail } from './order.service.ts'

export interface CancelOrderRequest {
  userId: string
  code: string
  reason: string | null
  now: Date
}

/**
 * Khách huỷ đơn của mình khi còn PENDING (BR-08, FR-ORD-10). Đổi trạng thái, trả kho và ghi
 * lịch sử nằm trong một transaction (BR-09), qua `applyTransition` dùng chung với nhân viên.
 * Khoá dòng đơn rồi mới đọc, cộng điều kiện `status` và `version` trong câu UPDATE: hai lần huỷ
 * cùng lúc (hay khách huỷ đúng lúc nhân viên xác nhận) thì chỉ một bên đổi được, nên kho chỉ
 * được trả một lần.
 */
export function cancelOrder(request: CancelOrderRequest): Promise<OrderDetail> {
  return runInTransaction(async (tx) => {
    const order = await lockOrder({ code: request.code, userId: request.userId }, tx)
    if (order === null) throw notFound('đơn hàng')
    if (!canTransition(order.status, 'CANCELLED', 'CUSTOMER')) throw notCancellable(order)
    const { userId, reason, now } = request
    const changed = await applyTransition(
      { order, to: 'CANCELLED', actorId: userId, reason, now },
      tx,
    )
    // Bị yêu cầu khác đổi trước: lúc này đơn không còn PENDING nữa.
    if (!changed) throw notCancellable(order)
    return getOrderDetail(order.id, tx)
  })
}

function notCancellable(order: OrderForTransition): AppError {
  return new AppError('INVALID_TRANSITION', {
    detail: 'Chỉ huỷ được đơn đang chờ xác nhận.',
    errors: [{ from: order.status, to: 'CANCELLED' }],
  })
}
