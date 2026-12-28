import { randomBytes } from 'node:crypto'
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
import { isSameCart, requestHash } from '../models/checkout.ts'
import { orderCode } from '../models/order-code.ts'
import {
  countPendingCodOrders,
  findOrderByIdempotencyKey,
  insertOrder,
} from '../repositories/order.repository.ts'
import { insertPayment } from '../repositories/payment.repository.ts'
import { priceCheckout } from './checkout.service.ts'
import { assertExpectedTotal, shippingSnapshot, takeStock } from './order-lines.service.ts'
import { withPaymentUrl, type OrderWithPaymentUrl } from './payment-link.service.ts'
import { claimPromoCode, guardPromoLookup } from './promo-code.service.ts'

/** Số lần chạy lại khi ghi đơn gặp lỗi unique (mã đơn trùng, xác suất ~1/32⁶, hoặc key trùng). */
const WRITE_ATTEMPTS = 3
/** BR-29: đơn COD trừ kho ngay và không tự huỷ, nên số đơn chưa xác nhận phải có trần. */
const MAX_PENDING_COD_ORDERS = 5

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
  // Gửi lại đơn đã tạo không phải lần tra mã mới (FR-ORD-04)
  if ((await findOrderByIdempotencyKey(request.userId, request.idempotencyKey)) === null)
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

/** Khoá user làm các lần đặt chạy lần lượt, nên đếm không bị chen. */
async function assertCodAllowed(userId: string, tx: Db): Promise<void> {
  if ((await countPendingCodOrders(userId, tx)) < MAX_PENDING_COD_ORDERS) return
  throw new AppError('ORDER_PENDING_LIMIT', {
    detail: `Bạn đang có ${MAX_PENDING_COD_ORDERS} đơn COD chờ xác nhận. Hãy đợi cửa hàng xác nhận hoặc trả bằng VNPay.`,
  })
}

async function createOrder(tx: Db, request: PlaceOrderRequest): Promise<string> {
  const { userId, input } = request
  const { lines, totals, promoCode, percent } = await priceCheckout(request, tx)
  const address = await findOwnedAddress(userId, input.addressId, tx)
  if (address === null) throw notFound('địa chỉ')
  if (input.paymentMethod === 'COD') await assertCodAllowed(userId, tx)

  assertExpectedTotal(input.expectedTotal, totals.total)
  if (!isSameCart(input.expectedLines, lines)) {
    throw new AppError('VERSION_CONFLICT', {
      detail: 'Giỏ hàng đã thay đổi. Hãy kiểm tra lại sản phẩm, size và số lượng.',
    })
  }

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
