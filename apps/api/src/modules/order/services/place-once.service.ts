import { randomBytes } from 'node:crypto'
import { AppError } from '../../../shared/infra/app-error.ts'
import { ordersPlaced } from '../../../shared/infra/metrics.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import {
  UniqueViolationError,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { markStockChanges } from '../../catalog/index.ts'
import { orderCode } from '../models/order-code.ts'
import {
  findOrderByIdempotencyKey,
  insertOrder,
  type NewOrder,
} from '../repositories/order.repository.ts'
import { insertPayment } from '../repositories/payment.repository.ts'
import { withPaymentUrl, type OrderWithPaymentUrl } from './payment-link.service.ts'

/** Số lần chạy lại khi ghi đơn gặp lỗi unique (mã đơn trùng, xác suất ~1/32⁶, hoặc key trùng). */
const WRITE_ATTEMPTS = 3

export interface PlacedOrder extends OrderWithPaymentUrl {
  /** true khi trả lại đơn đã tạo bằng cùng Idempotency-Key (200 thay vì 201). */
  replayed: boolean
}

interface OrderRequest {
  userId: string
  idempotencyKey: string
  now: Date
  clientIp: string | null
}

/**
 * Mỗi Idempotency-Key chỉ thành một đơn (FR-ORD-04). Tra key trước mọi kiểm tra khác: sau lần đặt
 * đầu giỏ đã rỗng, nên gửi lại phải trả đơn cũ chứ không báo CART_EMPTY. Khoá user làm các request
 * cùng key chạy lần lượt (NFR-03). Lỗi nghiệp vụ làm transaction rollback nên không giữ key.
 */
export async function placeOnce(
  request: OrderRequest,
  requestHash: string,
  create: (tx: Db) => Promise<string>,
): Promise<PlacedOrder> {
  const { id, replayed } = await retryOnDuplicate(() =>
    withUserLock(request.userId, async (tx) => {
      const existing = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey, tx)
      if (existing === null) return { id: await create(tx), replayed: false }
      if (existing.requestHash !== requestHash) {
        throw new AppError('IDEMPOTENCY_KEY_REUSED', {
          detail: 'Idempotency-Key này đã dùng cho một yêu cầu đặt hàng khác.',
        })
      }
      return { id: existing.id, replayed: true }
    }),
  )
  // Đọc chi tiết sau commit để không giữ khoá lâu hơn. Gửi lại thì nhận cùng giao dịch đang chờ.
  const placed = await withPaymentUrl(id, request)
  // Đơn rollback hay gửi lại cùng key không phải đơn mới (NFR-13)
  if (!replayed) ordersPlaced.inc({ payment_method: placed.order.paymentMethod })
  return { ...placed, replayed }
}

/**
 * Ghi đơn cùng những thứ không được thiếu trong cùng transaction: email xác nhận không đi trước đơn
 * thật (FR-NTF-01), đơn ONLINE luôn có giao dịch để trả (FR-PAY-01).
 */
export async function saveOrder(order: Omit<NewOrder, 'code'>, now: Date, tx: Db): Promise<string> {
  const { id } = await insertOrder({ ...order, code: orderCode(now, randomBytes(6)) }, tx)
  // BR-30: nơi gọi đã trừ kho trong cùng transaction
  await markStockChanges({ reason: 'ORDER_PLACED', orderId: id }, tx)
  await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)
  if (order.paymentMethod === 'ONLINE')
    await insertPayment({ orderId: id, amount: order.total }, tx)
  return id
}

/**
 * Lỗi unique làm PostgreSQL huỷ cả transaction, nên phải chạy lại `write` từ đầu ở bên ngoài.
 * Trùng mã đơn thì lần sau sinh mã khác; trùng key thì lần sau rơi vào nhánh replay.
 */
async function retryOnDuplicate<T>(write: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write()
    } catch (error) {
      if (!(error instanceof UniqueViolationError) || attempt >= WRITE_ATTEMPTS) throw error
    }
  }
}
