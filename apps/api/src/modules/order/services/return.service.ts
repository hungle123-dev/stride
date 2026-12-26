import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import type { ReturnRequestInput } from '../http/return.schema.ts'
import {
  refundAmount,
  returnableQuantities,
  returnDeadline,
  type BankAccount,
  type ReturnLine,
  type ReturnStatus,
} from '../models/return.ts'
import { lockOrderById } from '../repositories/order.repository.ts'
import { findOrderForReturn, insertReturn } from '../repositories/return.repository.ts'

export interface ReturnSummary {
  id: string
  status: ReturnStatus
  reason: string
  note: string | null
  refundAmount: number
  createdAt: Date
  items: ReturnLine[]
}

export interface OrderReturns {
  /** null: đơn chưa giao, đã quá hạn hay không còn món nào để trả */
  returnableUntil: Date | null
  returnable: ReturnLine[]
  requests: ReturnSummary[]
}

type ReturnableOrder = NonNullable<Awaited<ReturnType<typeof findOrderForReturn>>>

async function ownOrder(userId: string, code: string, db?: Db): Promise<ReturnableOrder> {
  const order = await findOrderForReturn({ code, userId }, db)
  if (order === null) throw notFound('đơn hàng')
  return order
}

function toOrderReturns(order: ReturnableOrder, now: Date): OrderReturns {
  const delivered = order.status === 'DELIVERED' ? order.history[0]?.createdAt : undefined
  const deadline = delivered === undefined ? undefined : returnDeadline(delivered)
  const open = deadline !== undefined && now <= deadline
  const returnable = [...returnableQuantities(order.items, order.returns)]
    .filter(([, quantity]) => open && quantity > 0)
    .map(([skuId, quantity]) => ({ skuId, quantity }))
  return {
    returnableUntil: returnable.length > 0 ? (deadline ?? null) : null,
    returnable,
    requests: order.returns,
  }
}

export async function getOrderReturns(
  userId: string,
  code: string,
  now: Date,
): Promise<OrderReturns> {
  return toOrderReturns(await ownOrder(userId, code), now)
}

/** BR-28: đơn COD không có kênh hoàn nên khách phải cho tài khoản; đơn online hoàn qua cổng. */
function codBankAccount(
  method: ReturnableOrder['paymentMethod'],
  account: BankAccount | undefined,
): BankAccount | null {
  if (method !== 'COD') return null
  if (account === undefined) throw fieldError('bankAccount', 'Nhập tài khoản nhận tiền hoàn')
  return account
}

/**
 * FR-RET-01. Khoá đơn rồi mới đọc: hai yêu cầu gửi cùng lúc chạy lần lượt, nên không trả được
 * quá số đã mua.
 */
export async function requestReturn({
  userId,
  code,
  input,
  now,
}: {
  userId: string
  code: string
  input: ReturnRequestInput
  now: Date
}): Promise<OrderReturns> {
  const { id } = await ownOrder(userId, code)
  return runInTransaction(async (tx) => {
    await lockOrderById(id, tx)
    const order = await ownOrder(userId, code, tx)
    const { returnable } = toOrderReturns(order, now)
    if (returnable.length === 0) {
      throw new AppError('RETURN_NOT_ALLOWED', {
        detail: 'Đơn chưa giao, đã quá 30 ngày hoặc không còn món nào để đổi trả.',
      })
    }
    const left = new Map(returnable.map((line) => [line.skuId, line.quantity]))
    if (input.items.some((line) => line.quantity > (left.get(line.skuId) ?? 0))) {
      throw fieldError('items', 'Số lượng vượt quá số còn đổi trả được')
    }
    const amount = refundAmount(order, input.items)
    const { reason, items } = input
    const bank = codBankAccount(order.paymentMethod, input.bankAccount)
    await insertReturn({ orderId: id, reason, refundAmount: amount, items, bank }, tx)
    const payload = { status: 'REQUESTED' as const, refundAmount: amount, note: null }
    await insertOutboxEvent({ type: 'RETURN_UPDATED', orderId: id, payload }, tx)
    return toOrderReturns(await ownOrder(userId, code, tx), now)
  })
}
