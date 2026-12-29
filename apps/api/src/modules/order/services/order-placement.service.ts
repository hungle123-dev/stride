import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { type Db } from '../../../shared/repositories/transaction.repository.ts'
import { findOwnedAddress } from '../../account/index.ts'
import { deleteOrderedLines } from '../../cart/index.ts'
import type { PlaceOrderInput } from '../http/order.schema.ts'
import { isSameCart, requestHash } from '../models/checkout.ts'
import {
  countPendingCodOrders,
  findOrderByIdempotencyKey,
} from '../repositories/order.repository.ts'
import { priceCheckout } from './checkout.service.ts'
import { assertExpectedTotal, shippingSnapshot, takeStock } from './order-lines.service.ts'
import { placeOnce, saveOrder, type PlacedOrder } from './place-once.service.ts'
import { claimPromoCode, forgivePromoLookup, guardPromoLookup } from './promo-code.service.ts'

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

/**
 * Đặt toàn bộ giỏ thành một đơn COD hoặc ONLINE (FR-ORD-01 → 07, FR-PAY-01). Mọi bước nằm trong một transaction đã
 * khoá user: hoặc trừ kho mọi dòng, ghi đơn và xoá giỏ, hoặc không có gì thay đổi (BR-05).
 */
export async function placeOrder(request: PlaceOrderRequest): Promise<PlacedOrder> {
  // Gửi lại đơn đã tạo không phải lần tra mã mới (FR-ORD-04)
  const replay = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey)
  const code = replay === null ? (request.input.promoCode ?? undefined) : undefined
  await guardPromoLookup(request.userId, code, request.now)
  const placed = await placeOnce(request, requestHash(request.input), (tx) =>
    createOrder(tx, request),
  )
  await forgivePromoLookup(request.userId, code)
  return placed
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
  if (promoCode !== null) {
    await claimPromoCode({ code: promoCode, userId, percent, now: request.now }, tx)
  }
  const id = await saveOrder(
    {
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
    request.now,
    tx,
  )
  await deleteOrderedLines(
    userId,
    lines.map((line) => line.skuId),
    tx,
  )
  return id
}
