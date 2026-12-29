import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { can, type Role } from '../../../shared/models/role.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import { incrementStock, markStockChanges, sizeText } from '../../catalog/index.ts'
import type { ReturnListQuery, ReturnTransitionInput } from '../http/return.schema.ts'
import { bySkuId } from '../models/lock-order.ts'
import { nextReturnStatuses, type BankAccount, type ReturnStatus } from '../models/return.ts'
import { lockOrderById } from '../repositories/order.repository.ts'
import { findCharges } from '../repositories/payment.repository.ts'
import {
  countReturns,
  findReturnById,
  findReturns,
  updateReturnStatus,
} from '../repositories/return.repository.ts'
import { writeRefund } from './refund.service.ts'
import type { ReturnSummary } from './return.service.ts'

export interface AdminReturn extends Omit<ReturnSummary, 'items'> {
  orderCode: string
  customer: { email: string; fullName: string }
  items: { skuId: string; quantity: number; name: string }[]
  nextStatuses: readonly ReturnStatus[]
  /** null: đơn không cần, hoặc người xem không được ghi nhận hoàn tiền */
  bankAccount: BankAccount | null
}

type ReturnRow = NonNullable<Awaited<ReturnType<typeof findReturnById>>>

/** Ghi nhận hoàn tiền cần quyền riêng. */
const mayMoveTo = (to: ReturnStatus, role: Role) => to !== 'REFUNDED' || can(role, 'refund:record')

/** Bước tiếp theo mà người có vai trò này làm được. */
const nextStatusesFor = (from: ReturnStatus, role: Role) =>
  nextReturnStatuses(from).filter((to) => mayMoveTo(to, role))

function toAdminReturn(row: ReturnRow, role: Role): AdminReturn {
  const { order, orderId: _orderId, items, bankName, bankAccount, bankHolder, ...request } = row
  // Số tài khoản chỉ người chuyển tiền cần thấy
  const visible = can(role, 'refund:record') && bankName && bankAccount && bankHolder
  const names = new Map(
    order.items.map((i) => [i.skuId, `${i.productName} (${i.colorwayName}, ${sizeText(i.size)})`]),
  )
  return {
    ...request,
    orderCode: order.code,
    customer: order.user,
    items: items.map((line) => ({ ...line, name: names.get(line.skuId) ?? '' })),
    nextStatuses: nextStatusesFor(request.status, role),
    bankAccount: visible ? { bank: bankName, number: bankAccount, holder: bankHolder } : null,
  }
}

export async function listReturns(
  { status, page, limit }: ReturnListQuery,
  role: Role,
): Promise<Page<AdminReturn>> {
  const [total, rows] = await Promise.all([
    countReturns(status),
    findReturns({ status, ...pageWindow({ page, limit }) }),
  ])
  const data = rows.map((row) => toAdminReturn(row, role))
  return toPage(data, { page, limit }, total)
}

/**
 * FR-RET-02. Đổi trạng thái bằng UPDATE có điều kiện, nên hai lần bấm chỉ một lần thắng: hàng
 * không nhập kho hai lần. Nhập kho, ghi sự kiện email nằm cùng transaction.
 */
export async function transitionReturn(
  id: string,
  { to, note, restock = true }: ReturnTransitionInput,
  { actorId, role }: { actorId: string; role: Role },
): Promise<AdminReturn> {
  if (!mayMoveTo(to, role)) {
    throw new AppError('FORBIDDEN', { detail: 'Chỉ quản trị mới ghi nhận hoàn tiền.' })
  }
  if (to === 'REJECTED' && note === undefined) throw fieldError('note', 'Nhập lý do từ chối')
  return runInTransaction(async (tx) => {
    const found = await findReturnById(id, tx)
    if (found === null) throw notFound('yêu cầu đổi trả')
    // Khoá đơn trước như mọi luồng đụng tới đơn, rồi đọc lại yêu cầu
    await lockOrderById(found.orderId, tx)
    const current = await returnOrNotFound(id, tx)
    const change = { id, from: current.status, to, note: note ?? null }
    const allowed = nextReturnStatuses(current.status).includes(to)
    if (!allowed || !(await updateReturnStatus(change, tx))) {
      throw new AppError('INVALID_TRANSITION', {
        detail: 'Không chuyển được yêu cầu sang trạng thái này.',
        errors: [{ from: current.status, to }],
      })
    }
    if (to === 'RECEIVED' && restock) {
      await markStockChanges({ reason: 'RETURN_RECEIVED', orderId: current.orderId, actorId }, tx)
      // Theo `sku_id` tăng dần như lúc đặt và huỷ, để không deadlock
      for (const line of current.items.toSorted(bySkuId)) {
        await incrementStock(line.skuId, line.quantity, tx)
      }
    }
    if (to === 'REFUNDED') await refundReturn(current, actorId, tx)
    const payload = { status: to, refundAmount: current.refundAmount, note: note ?? null }
    await insertOutboxEvent({ type: 'RETURN_UPDATED', orderId: current.orderId, payload }, tx)
    const before = { status: current.status }
    const log = { actorId, targetId: id, targetLabel: current.order.code, before }
    const after = { ...payload, ...(to === 'RECEIVED' && { restock }) }
    await recordAudit({ ...log, action: 'return.transition', after }, tx)
    return toAdminReturn(await returnOrNotFound(id, tx), role)
  })
}

/** Đơn được giảm hết thì không có đồng nào để hoàn, nên không ghi dòng nào. */
async function refundReturn(request: ReturnRow, createdById: string, tx: Db): Promise<void> {
  const { id: returnId, orderId, refundAmount: amount } = request
  if (amount === 0) return
  const held = (await findCharges(orderId, tx)).find((charge) => charge.refundedAt === null)
  const refund = { orderId, returnId, paymentId: held?.id ?? null, amount }
  await writeRefund({ ...refund, createdById, createdAt: new Date() }, tx)
}

async function returnOrNotFound(id: string, tx: Db): Promise<ReturnRow> {
  const row = await findReturnById(id, tx)
  if (row === null) throw notFound('yêu cầu đổi trả')
  return row
}
