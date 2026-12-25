import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { incrementStock } from '../../catalog/index.ts'
import type { ReturnListQuery, ReturnTransitionInput } from '../http/return.schema.ts'
import { bySkuId } from '../models/lock-order.ts'
import { nextReturnStatuses, type ReturnStatus } from '../models/return.ts'
import { insertOutboxEvent } from '../repositories/outbox.repository.ts'
import {
  findReturnById,
  findReturns,
  updateReturnStatus,
} from '../repositories/return.repository.ts'
import type { ReturnSummary } from './return.service.ts'

export interface AdminReturn extends Omit<ReturnSummary, 'items'> {
  orderCode: string
  customer: { email: string; fullName: string }
  items: { skuId: string; quantity: number; name: string }[]
  nextStatuses: readonly ReturnStatus[]
}

type ReturnRow = NonNullable<Awaited<ReturnType<typeof findReturnById>>>

function toAdminReturn({ order, orderId: _orderId, items, ...request }: ReturnRow): AdminReturn {
  const names = new Map(
    order.items.map((i) => [i.skuId, `${i.productName} (${i.colorwayName}, size ${i.size})`]),
  )
  return {
    ...request,
    orderCode: order.code,
    customer: order.user,
    items: items.map((line) => ({ ...line, name: names.get(line.skuId) ?? '' })),
    nextStatuses: nextReturnStatuses(request.status),
  }
}

export async function listReturns({
  status,
  page,
  limit,
}: ReturnListQuery): Promise<Page<AdminReturn>> {
  const [total, rows] = await findReturns({ status, ...pageWindow({ page, limit }) })
  return toPage(rows.map(toAdminReturn), { page, limit }, total)
}

/**
 * FR-RET-02. Đổi trạng thái bằng UPDATE có điều kiện, nên hai lần bấm chỉ một lần thắng: hàng
 * không nhập kho hai lần. Nhập kho, ghi sự kiện email nằm cùng transaction.
 */
export async function transitionReturn(
  id: string,
  { to, note }: ReturnTransitionInput,
): Promise<AdminReturn> {
  if (to === 'REJECTED' && note === undefined) throw fieldError('note', 'Nhập lý do từ chối')
  await runInTransaction(async (tx) => {
    const current = await findReturnById(id, tx)
    if (current === null) throw notFound('yêu cầu đổi trả')
    const change = { id, from: current.status, to, note: note ?? null }
    const allowed = nextReturnStatuses(current.status).includes(to)
    if (!allowed || !(await updateReturnStatus(change, tx))) {
      throw new AppError('INVALID_TRANSITION', {
        detail: 'Không chuyển được yêu cầu sang trạng thái này.',
        errors: [{ from: current.status, to }],
      })
    }
    if (to === 'RECEIVED') {
      // Theo `sku_id` tăng dần như lúc đặt và huỷ, để không deadlock
      for (const line of current.items.toSorted(bySkuId)) {
        await incrementStock(line.skuId, line.quantity, tx)
      }
    }
    const payload = { status: to, refundAmount: current.refundAmount, note: note ?? null }
    await insertOutboxEvent({ type: 'RETURN_UPDATED', orderId: current.orderId, payload }, tx)
  })
  const updated = await findReturnById(id)
  if (updated === null) throw notFound('yêu cầu đổi trả')
  return toAdminReturn(updated)
}
