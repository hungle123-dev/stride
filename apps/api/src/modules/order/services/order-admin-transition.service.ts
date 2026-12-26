import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import type { TransitionInput } from '../http/order-admin.schema.ts'
import { canTransition, requiresReason } from '../models/order-status.ts'
import { awaitsPayment } from '../models/payment.ts'
import { lockOrderForUpdate, type OrderForTransition } from '../repositories/order.repository.ts'
import { getAdminOrder, type AdminOrderDetail } from './order-admin.service.ts'
import { applyTransition } from './order-transition.service.ts'

export interface AdminTransitionRequest {
  code: string
  input: TransitionInput
  userId: string
  now: Date
}

/**
 * Nhân viên chuyển trạng thái đơn theo SRS mục 3.1 (FR-ADM-06). `version` gửi lên là số nhân
 * viên đang thấy: đơn đã đổi từ lúc đó thì trả 409 `VERSION_CONFLICT`, kể cả khi hai người bấm
 * cùng lúc, nên chỉ yêu cầu đầu tiên thành công và chỉ có một dòng lịch sử (FR-ADM-07).
 */
export async function transitionOrder(request: AdminTransitionRequest): Promise<AdminOrderDetail> {
  const { code, input, userId, now } = request
  return runInTransaction(async (tx) => {
    const order = await lockOrderForUpdate({ code }, tx)
    if (order === null) throw notFound('đơn hàng')
    // Kiểm `version` trước: số đã cũ thì trạng thái nhân viên đang thấy cũng không còn đúng
    if (order.version !== input.version) throw versionConflict(order)
    if (!canTransition(order.status, input.to, 'STAFF')) {
      throw new AppError('INVALID_TRANSITION', {
        detail: 'Không chuyển được đơn sang trạng thái này.',
        errors: [{ from: order.status, to: input.to }],
      })
    }
    if (input.to === 'CONFIRMED' && awaitsPayment(order)) {
      throw new AppError('ORDER_NOT_PAID', {
        detail: 'Đơn thanh toán online chưa được trả nên chưa xác nhận được.',
      })
    }
    if (requiresReason(order.status, input.to) && input.reason === undefined) {
      throw fieldError('reason', 'Nhập lý do huỷ đơn')
    }
    if (input.to === 'SHIPPING' && input.trackingCode === undefined) {
      throw fieldError('trackingCode', 'Nhập mã vận đơn')
    }
    const transition = {
      order,
      to: input.to,
      userId,
      reason: input.reason ?? null,
      // Mã gửi kèm bước khác thì bỏ qua
      trackingCode: input.to === 'SHIPPING' ? input.trackingCode : undefined,
      now,
    }
    if (!(await applyTransition(transition, tx))) throw versionConflict(order)
    return getAdminOrder(code, tx)
  })
}

function versionConflict(order: OrderForTransition): AppError {
  return new AppError('VERSION_CONFLICT', {
    detail: 'Đơn vừa được người khác cập nhật. Hãy tải lại rồi thử lại.',
    errors: [{ status: order.status, version: order.version }],
  })
}
