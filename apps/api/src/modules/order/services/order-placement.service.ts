import { createHash, randomBytes } from 'node:crypto'
import { SHIPPING_RULE } from '../../../config.ts'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { ordersPlaced } from '../../../shared/infra/metrics.ts'
import {
  UniqueViolationError,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { findOwnedAddress } from '../../account/index.ts'
import {
  deleteOrderedLines,
  findCartLines,
  orderTotals,
  toCartLineInput,
  type CartLineRow,
} from '../../cart/index.ts'
import type { PlaceOrderInput } from '../http/order.schema.ts'
import { orderCode } from '../models/order-code.ts'
import { findOrderByIdempotencyKey, insertOrder } from '../repositories/order.repository.ts'
import { insertOutboxEvent } from '../repositories/outbox.repository.ts'
import { insertPayment } from '../repositories/payment.repository.ts'
import { shippingSnapshot, takeStock, toOrderLine } from './order-lines.service.ts'
import { withPaymentUrl, type OrderWithPaymentUrl } from './payment-link.service.ts'

/** Số lần chạy lại khi ghi đơn gặp lỗi unique (mã đơn trùng, xác suất ~1/32⁶, hoặc key trùng). */
const WRITE_ATTEMPTS = 3

export interface PlaceOrderRequest {
  userId: string
  idempotencyKey: string
  input: PlaceOrderInput
  now: Date
  /** IP của khách; VNPay ghi vào giao dịch (`vnp_IpAddr`). */
  clientIp: string | null
}

export interface PlacedOrder extends OrderWithPaymentUrl {
  /** true khi trả lại đơn đã tạo bằng cùng Idempotency-Key (200 thay vì 201). */
  replayed: boolean
}

/**
 * Đặt toàn bộ giỏ thành một đơn COD hoặc ONLINE (FR-ORD-01 → 07, FR-PAY-01). Mọi bước nằm trong một transaction đã
 * khoá user: hoặc trừ kho mọi dòng, ghi đơn và xoá giỏ, hoặc không có gì thay đổi (BR-05).
 */
export async function placeOrder(request: PlaceOrderRequest): Promise<PlacedOrder> {
  for (let attempt = 1; ; attempt++) {
    try {
      const placed = await withUserLock(request.userId, (tx) => placeOrderIn(tx, request))
      // Đếm sau commit: đơn rollback hay gửi lại cùng key không phải đơn mới (NFR-13)
      if (!placed.replayed) ordersPlaced.inc({ payment_method: placed.order.paymentMethod })
      return placed
    } catch (error) {
      // Lỗi unique làm PostgreSQL huỷ cả transaction, nên phải thử lại từ đầu ở bên ngoài.
      // Trùng mã đơn thì lần sau sinh mã khác; trùng key thì lần sau rơi vào nhánh replay.
      if (!(error instanceof UniqueViolationError) || attempt >= WRITE_ATTEMPTS) throw error
    }
  }
}

/**
 * Tra key trước mọi kiểm tra khác (FR-ORD-04): sau lần đặt đầu giỏ đã rỗng, nên gửi lại phải
 * trả đơn cũ chứ không báo CART_EMPTY. Khoá user làm các request cùng key chạy lần lượt, nên
 * request đến sau luôn thấy đơn mà request trước đã ghi (NFR-03). Lỗi nghiệp vụ làm
 * transaction rollback nên không giữ key: gửi lại thì chạy lại.
 */
async function placeOrderIn(tx: Db, request: PlaceOrderRequest): Promise<PlacedOrder> {
  const existing = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey, tx)
  if (existing === null) {
    const id = await createOrder(tx, request)
    return { ...(await withPaymentUrl(id, request, tx)), replayed: false }
  }
  if (existing.requestHash !== requestHash(request.input)) {
    throw new AppError('IDEMPOTENCY_KEY_REUSED', {
      detail: 'Idempotency-Key này đã dùng cho một yêu cầu đặt hàng khác.',
    })
  }
  // Gửi lại thì trả cùng giao dịch đang chờ, không mở giao dịch thứ hai
  return { ...(await withPaymentUrl(existing.id, request, tx)), replayed: true }
}

async function createOrder(tx: Db, request: PlaceOrderRequest): Promise<string> {
  const { userId, input } = request
  const rows = await findCartLines(userId, tx)
  assertOrderable(rows)
  const address = await findOwnedAddress(userId, input.addressId, tx)
  if (address === null) throw notFound('địa chỉ')

  const lines = rows.map(toOrderLine)
  const totals = orderTotals(lines, SHIPPING_RULE)
  assertExpectedTotal(input.expectedTotal, totals.total)

  await takeStock(lines, tx)
  const { id } = await insertOrder(
    {
      code: orderCode(request.now, randomBytes(6)),
      userId,
      paymentMethod: input.paymentMethod,
      ...totals,
      ...shippingSnapshot(address),
      note: input.note ?? null,
      idempotencyKey: request.idempotencyKey,
      requestHash: requestHash(input),
      lines,
    },
    tx,
  )
  await deleteOrderedLines(
    userId,
    lines.map((line) => line.skuId),
    tx,
  )
  // Cùng transaction với đơn (FR-NTF-01): email xác nhận không bao giờ đi trước đơn thật
  await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)
  // Cùng transaction (FR-PAY-01): không có đơn ONLINE nào thiếu giao dịch để trả
  if (input.paymentMethod === 'ONLINE')
    await insertPayment({ orderId: id, amount: totals.total }, tx)
  return id
}

/** FR-ORD-07: giỏ rỗng hoặc có dòng ngừng bán thì không đặt được. */
function assertOrderable(rows: CartLineRow[]): void {
  if (rows.length === 0) throw new AppError('CART_EMPTY', { detail: 'Giỏ hàng đang trống.' })
  const unavailable = rows.filter((row) => !toCartLineInput(row).isActive)
  if (unavailable.length > 0) {
    throw new AppError('ITEM_UNAVAILABLE', {
      detail: 'Giỏ có sản phẩm đã ngừng bán. Hãy bỏ ra trước khi đặt.',
      errors: unavailable.map((row) => ({ skuId: row.sku.id })),
    })
  }
}

/** FR-ORD-03: khách phải thấy đúng tổng tiền sẽ trả trước khi đơn được tạo (BR-06). */
function assertExpectedTotal(expectedTotal: number, total: number): void {
  if (total === expectedTotal) return
  throw new AppError('PRICE_CHANGED', {
    detail: 'Giá đã thay đổi. Hãy xem lại giỏ hàng.',
    errors: [{ expectedTotal, total }],
  })
}

/**
 * Dấu vân tay của nội dung yêu cầu, để ORD-03 phân biệt gửi lại cùng đơn với dùng lại key cho
 * đơn khác (FR-ORD-04). Các trường đặt theo thứ tự cố định nên thứ tự trong JSON khách gửi không ảnh hưởng.
 */
export function requestHash(input: PlaceOrderInput): string {
  const fields: (string | number | null)[] = [
    input.addressId,
    input.note ?? null,
    input.expectedTotal,
  ]
  // Đơn COD giữ đúng chuỗi cũ, để key của đơn đặt trước PAY-01 vẫn khớp khi gửi lại
  if (input.paymentMethod === 'ONLINE') fields.push('ONLINE')
  const canonical = JSON.stringify(fields)
  return createHash('sha256').update(canonical).digest('hex')
}
