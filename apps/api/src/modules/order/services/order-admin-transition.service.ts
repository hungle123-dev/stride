import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import type { TrackingInput, TransitionInput } from '../http/order-admin.schema.ts'
import { canTransition, requiresReason } from '../models/order-status.ts'
import { awaitsPayment } from '../models/payment.ts'
import {
  lockOrder,
  updateTracking,
  type OrderForTransition,
} from '../repositories/order.repository.ts'
import { getAdminOrder, type AdminOrderDetail } from './order-admin.service.ts'
import { applyTransition } from './order-transition.service.ts'

export interface AdminTransitionRequest {
  code: string
  input: TransitionInput
  actorId: string
  now: Date
}

/**
 * Nhân viên chuyển trạng thái đơn theo SRS mục 3.1 (FR-ADM-06). `version` gửi lên là số nhân
 * viên đang thấy: đơn đã đổi từ lúc đó thì trả 409 `VERSION_CONFLICT`, kể cả khi hai người bấm
 * cùng lúc, nên chỉ yêu cầu đầu tiên thành công và chỉ có một dòng lịch sử (FR-ADM-07).
 */
export async function transitionOrder(request: AdminTransitionRequest): Promise<AdminOrderDetail> {
  const { code, input, actorId, now } = request
  return runInTransaction(async (tx) => {
    const order = await lockSeenOrder(code, input.version, tx)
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
    // BR-09: hàng còn trong kho thì luôn cộng lại; chỉ hàng đang đi đường mới có thể mất hay hỏng
    const restock = order.status !== 'SHIPPING' || input.restock !== false
    const transition = {
      order,
      restock,
      to: input.to,
      actorId,
      reason: input.reason ?? null,
      // Mã gửi kèm bước khác thì bỏ qua
      trackingCode: input.to === 'SHIPPING' ? input.trackingCode : undefined,
      carrier: input.to === 'SHIPPING' ? input.carrier : undefined,
      now,
    }
    if (!(await applyTransition(transition, tx))) throw versionConflict(order)
    if (input.to === 'CANCELLED' && !restock) {
      // Hàng ra khỏi sổ mà không bán: phải tra lại được ai quyết
      const log = { actorId, targetId: order.id, targetLabel: code, after: { restock } }
      await recordAudit({ ...log, action: 'order.write_off' }, tx)
    }
    return getAdminOrder(code, tx)
  })
}

export interface TrackingRequest {
  code: string
  input: TrackingInput
  actorId: string
}

/** FR-ADM-18: sửa mã hay hãng gõ nhầm khi đơn còn đang giao. Ghi nhật ký vì trạng thái không đổi. */
export async function changeTrackingCode(request: TrackingRequest): Promise<AdminOrderDetail> {
  const { code, input, actorId } = request
  return runInTransaction(async (tx) => {
    const order = await lockSeenOrder(code, input.version, tx)
    if (order.status !== 'SHIPPING') {
      throw new AppError('INVALID_TRANSITION', {
        detail: 'Chỉ sửa được mã vận đơn khi đơn đang giao.',
      })
    }
    const before = { trackingCode: order.trackingCode, carrier: order.carrier }
    // Không gửi hãng thì giữ hãng đang có
    const after = { trackingCode: input.trackingCode, carrier: input.carrier ?? order.carrier }
    // Lưu lại đúng như cũ thì không tăng `version`, để người khác không bị báo xung đột vô cớ
    if (before.trackingCode !== after.trackingCode || before.carrier !== after.carrier) {
      await updateTracking(order.id, after, tx)
      const log = { actorId, targetId: order.id, targetLabel: code }
      await recordAudit({ ...log, action: 'order.tracking', before, after }, tx)
    }
    return getAdminOrder(code, tx)
  })
}

/** Khoá đơn và đối chiếu `version` nhân viên đang thấy (FR-ADM-07). */
async function lockSeenOrder(code: string, version: number, tx: Db): Promise<OrderForTransition> {
  const order = await lockOrder({ code }, tx)
  if (order === null) throw notFound('đơn hàng')
  if (order.version !== version) throw versionConflict(order)
  return order
}

function versionConflict(order: OrderForTransition): AppError {
  return new AppError('VERSION_CONFLICT', {
    detail: 'Đơn vừa được người khác cập nhật. Hãy tải lại rồi thử lại.',
    errors: [{ status: order.status, version: order.version }],
  })
}
