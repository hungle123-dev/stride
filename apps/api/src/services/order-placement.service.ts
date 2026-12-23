import { createHash, randomBytes } from 'node:crypto'
import { config } from '../config.ts'
import { orderTotals, priceLine, shippingRule, toCartLineInput } from '../models/cart.ts'
import { bySkuId } from '../models/lock-order.ts'
import type { Money } from '../models/money.ts'
import { orderCode } from '../models/order-code.ts'
import type { OrderDetail } from '../models/order-detail.ts'
import { findOwnedAddress } from '../repositories/address.repository.ts'
import {
  deleteOrderedLines,
  findCartLines,
  type CartLineRow,
} from '../repositories/cart.repository.ts'
import {
  findOrderByIdempotencyKey,
  insertOrder,
  type NewOrderLine,
} from '../repositories/order.repository.ts'
import { insertOutboxEvent } from '../repositories/outbox.repository.ts'
import { decrementStock, findStocks } from '../repositories/sku.repository.ts'
import { UniqueViolationError, type Db } from '../repositories/transaction.repository.ts'
import { AppError, notFound } from '../utils/app-error.ts'
import type { PlaceOrderInput } from '../validators/order.schema.ts'
import { getOrderDetail } from './order.service.ts'
import { withUserLock } from './user-lock.service.ts'

const SHIPPING_RULE = shippingRule(config.SHIPPING_FEE, config.FREE_SHIPPING_THRESHOLD)

/** Số lần chạy lại khi ghi đơn gặp lỗi unique (mã đơn trùng, xác suất ~1/32⁶, hoặc key trùng). */
const WRITE_ATTEMPTS = 3

export interface PlaceOrderRequest {
  userId: string
  idempotencyKey: string
  input: PlaceOrderInput
  now: Date
}

export interface PlacedOrder {
  order: OrderDetail
  /** true khi trả lại đơn đã tạo bằng cùng Idempotency-Key (200 thay vì 201). */
  replayed: boolean
}

/**
 * Đặt toàn bộ giỏ thành một đơn COD (FR-ORD-01 → 07). Mọi bước nằm trong một transaction đã
 * khoá user: hoặc trừ kho mọi dòng, ghi đơn và xoá giỏ, hoặc không có gì thay đổi (BR-05).
 */
export async function placeOrder(request: PlaceOrderRequest): Promise<PlacedOrder> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await withUserLock(request.userId, (tx) => placeOrderIn(tx, request))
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
  if (existing === null) return { order: await createOrder(tx, request), replayed: false }
  if (existing.requestHash !== requestHash(request.input)) {
    throw new AppError('IDEMPOTENCY_KEY_REUSED', {
      detail: 'Idempotency-Key này đã dùng cho một yêu cầu đặt hàng khác.',
    })
  }
  return { order: await getOrderDetail(existing.id, tx), replayed: true }
}

async function createOrder(tx: Db, request: PlaceOrderRequest): Promise<OrderDetail> {
  const { userId, input } = request
  const rows = await findCartLines(userId, tx)
  assertOrderable(rows)
  const address = await findOwnedAddress(userId, input.addressId, tx)
  if (address === null) throw notFound('địa chỉ')

  const lines = rows.map(toOrderLine)
  const totals = orderTotals(lines, SHIPPING_RULE)
  if (totals.total !== input.expectedTotal) {
    throw new AppError('PRICE_CHANGED', {
      detail: 'Giá đã thay đổi. Hãy xem lại giỏ hàng.',
      errors: [{ expectedTotal: input.expectedTotal, total: totals.total }],
    })
  }

  await takeStock(lines, tx)
  const { id } = await insertOrder(
    {
      code: orderCode(request.now, randomBytes(6)),
      userId,
      ...totals,
      shipRecipientName: address.recipientName,
      shipPhone: address.phone,
      shipProvince: address.province,
      shipDistrict: address.district,
      shipWard: address.ward,
      shipStreet: address.street,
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
  return getOrderDetail(id, tx)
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

/** Bản chụp một dòng lúc đặt (BR-11), giá do server tính (BR-06). */
function toOrderLine(row: CartLineRow): NewOrderLine & { lineTotal: Money } {
  const { sku, quantity } = row
  const { unitPrice, lineTotal } = priceLine(toCartLineInput(row))
  return {
    skuId: sku.id,
    productName: sku.colorway.product.name,
    colorwayName: sku.colorway.name,
    styleCode: sku.colorway.styleCode,
    size: sku.size,
    imageUrl: sku.colorway.images[0]?.url ?? null,
    unitPrice,
    quantity,
    lineTotal,
  }
}

/**
 * Trừ kho theo `sku_id` tăng dần (04-database mục 5): hai đơn chứa cùng các SKU luôn khoá
 * theo cùng một thứ tự nên không deadlock (TC-ORD-05). Thiếu dòng nào thì báo hết các dòng
 * thiếu, và lỗi làm transaction rollback những dòng đã trừ.
 */
async function takeStock(lines: NewOrderLine[], tx: Db): Promise<void> {
  const sorted = lines.toSorted(bySkuId)
  const short: NewOrderLine[] = []
  for (const line of sorted) {
    if (!(await decrementStock(line.skuId, line.quantity, tx))) short.push(line)
  }
  if (short.length === 0) return
  const stocks = await findStocks(
    short.map((line) => line.skuId),
    tx,
  )
  throw new AppError('OUT_OF_STOCK', {
    detail: short
      .map(
        (line) =>
          `Size ${line.size} của ${line.productName} (${line.colorwayName}) chỉ còn ${stocks.get(line.skuId) ?? 0}.`,
      )
      .join(' '),
    errors: short.map((line) => ({
      skuId: line.skuId,
      requested: line.quantity,
      available: stocks.get(line.skuId) ?? 0,
    })),
  })
}

/**
 * Dấu vân tay của nội dung yêu cầu, để ORD-03 phân biệt gửi lại cùng đơn với dùng lại key cho
 * đơn khác (FR-ORD-04). Các trường đặt theo thứ tự cố định nên thứ tự trong JSON khách gửi không ảnh hưởng.
 */
export function requestHash(input: PlaceOrderInput): string {
  const canonical = JSON.stringify([input.addressId, input.note ?? null, input.expectedTotal])
  return createHash('sha256').update(canonical).digest('hex')
}
