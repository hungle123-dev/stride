import { createHash, randomBytes } from 'node:crypto'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { ordersPlaced } from '../../../shared/infra/metrics.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import {
  UniqueViolationError,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { findOwnedAddress } from '../../account/index.ts'
import { deleteOrderedLines } from '../../cart/index.ts'
import type { PlaceOrderInput } from '../http/order.schema.ts'
import { orderCode } from '../models/order-code.ts'
import { findOrderByIdempotencyKey, insertOrder } from '../repositories/order.repository.ts'
import { insertPayment } from '../repositories/payment.repository.ts'
import { assertSameCart, checkoutSnapshot } from './checkout-guard.service.ts'
import { priceCheckout } from './checkout.service.ts'
import { shippingSnapshot, takeStock } from './order-lines.service.ts'
import { withPaymentUrl, type OrderWithPaymentUrl } from './payment-link.service.ts'
import { claimPromoCode, guardPromoLookup } from './promo-code.service.ts'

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
  await guardPromoLookup(request.userId, request.input.promoCode ?? undefined, request.now)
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
  const { lines, totals, promoCode, percent } = await priceCheckout(request, tx)
  const address = await findOwnedAddress(userId, input.addressId, tx)
  if (address === null) throw notFound('địa chỉ')

  assertExpectedTotal(input.expectedTotal, totals.total)
  assertSameCart(input.expectedLines, lines)

  await takeStock(lines, tx)
  // Sau kho: thứ tự khoá luôn là đơn → SKU → mã
  if (promoCode !== null) await claimPromoCode({ code: promoCode, percent, now: request.now }, tx)
  const { id } = await insertOrder(
    {
      code: orderCode(request.now, randomBytes(6)),
      userId,
      paymentMethod: input.paymentMethod,
      shippingMethod: input.shippingMethod,
      ...totals,
      promoCode,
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
  // Giao tiêu chuẩn cũng vậy, để key của đơn đặt trước ORD-12 vẫn khớp
  if (input.shippingMethod !== 'STANDARD') fields.push(input.shippingMethod)
  const hashed = input.promoCode === undefined ? fields : [...fields, { promo: input.promoCode }]
  const canonical = JSON.stringify(
    input.expectedLines ? [...hashed, { lines: checkoutSnapshot(input.expectedLines) }] : hashed,
  )
  return createHash('sha256').update(canonical).digest('hex')
}
