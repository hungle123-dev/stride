import { createHash, randomBytes } from 'node:crypto'
import { orderTotals, priceLine } from '../models/cart.ts'
import { bySkuId } from '../models/lock-order.ts'
import { toMoney, type Money } from '../models/money.ts'
import { orderCode } from '../models/order-code.ts'
import { toPage, type Page } from '../models/page.ts'
import type { OrderStatus } from '../models/order-status.ts'
import { findOwnedAddress, type AddressRow } from '../repositories/address.repository.ts'
import {
  deleteOrderedLines,
  findCartLines,
  type CartLineRow,
} from '../repositories/cart.repository.ts'
import {
  decrementStock,
  DuplicateOrderError,
  findOrderByIdempotencyKey,
  countOrders,
  findOrderDetailById,
  findOrderSummaries,
  findOwnedOrderDetail,
  findStocks,
  insertOrder,
  type NewOrderLine,
  type OrderDetailRow,
  type OrderSummaryRow,
} from '../repositories/order.repository.ts'
import type { Db } from '../repositories/transaction.repository.ts'
import { AppError } from '../utils/app-error.ts'
import type { OrderListQuery, PlaceOrderInput } from '../validators/order.schema.ts'
import { lineInput, SHIPPING_RULE } from './cart.service.ts'
import { withUserLock } from './user-lock.service.ts'

/** Số lần chạy lại khi ghi đơn gặp lỗi unique (mã đơn trùng, xác suất ~1/32⁶, hoặc key trùng). */
const WRITE_ATTEMPTS = 3

export interface OrderDetail {
  code: string
  status: OrderStatus
  paymentMethod: 'COD'
  paymentStatus: 'UNPAID' | 'PAID'
  subtotal: Money
  shippingFee: Money
  total: Money
  shippingAddress: Omit<AddressRow, 'id' | 'isDefault'>
  note: string | null
  items: OrderDetailItem[]
  history: {
    fromStatus: OrderStatus | null
    toStatus: OrderStatus
    reason: string | null
    createdAt: Date
  }[]
  cancelledAt: Date | null
  cancelReason: string | null
  createdAt: Date
}

export interface OrderDetailItem {
  skuId: string
  productName: string
  colorwayName: string
  styleCode: string
  size: string
  imageUrl: string | null
  unitPrice: Money
  quantity: number
  lineTotal: Money
}

/** Một dòng trong "Đơn của tôi" (FR-ORD-08). */
export interface OrderSummary {
  code: string
  status: OrderStatus
  total: Money
  /** Tổng số món trong đơn. */
  itemCount: number
  /** Món đầu tiên, để danh sách có tên và ảnh. */
  firstItem: { productName: string; imageUrl: string | null }
  createdAt: Date
}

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
      if (!(error instanceof DuplicateOrderError) || attempt >= WRITE_ATTEMPTS) throw error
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
    throw new AppError('IDEMPOTENCY_KEY_REUSED', 409, {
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
  if (address === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy địa chỉ.' })

  const lines = rows.map(toOrderLine)
  const totals = orderTotals(lines, SHIPPING_RULE)
  if (totals.total !== input.expectedTotal) {
    throw new AppError('PRICE_CHANGED', 409, {
      detail: 'Giá đã thay đổi, vui lòng xem lại giỏ hàng.',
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
  return getOrderDetail(id, tx)
}

/** FR-ORD-07: giỏ rỗng hoặc có dòng ngừng bán thì không đặt được. */
function assertOrderable(rows: CartLineRow[]): void {
  if (rows.length === 0) throw new AppError('CART_EMPTY', 422, { detail: 'Giỏ hàng đang trống.' })
  const unavailable = rows.filter((row) => !lineInput(row).isActive)
  if (unavailable.length > 0) {
    throw new AppError('ITEM_UNAVAILABLE', 422, {
      detail: 'Giỏ có sản phẩm đã ngừng bán, vui lòng bỏ ra trước khi đặt.',
      errors: unavailable.map((row) => ({ skuId: row.sku.id })),
    })
  }
}

/** Bản chụp một dòng lúc đặt (BR-11), giá do server tính (BR-06). */
function toOrderLine(row: CartLineRow): NewOrderLine & { lineTotal: Money } {
  const { sku, quantity } = row
  const { unitPrice, lineTotal } = priceLine(lineInput(row))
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
  const sorted = [...lines].sort(bySkuId)
  const short: NewOrderLine[] = []
  for (const line of sorted) {
    if (!(await decrementStock(line.skuId, line.quantity, tx))) short.push(line)
  }
  if (short.length === 0) return
  const stocks = await findStocks(
    short.map((line) => line.skuId),
    tx,
  )
  throw new AppError('OUT_OF_STOCK', 409, {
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

export async function getOrderDetail(id: string, db: Db): Promise<OrderDetail> {
  const row = await findOrderDetailById(id, db)
  if (row === null) throw new AppError('NOT_FOUND', 404)
  return toOrderDetail(row)
}

export function toOrderDetail(row: OrderDetailRow): OrderDetail {
  return {
    code: row.code,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    subtotal: toMoney(row.subtotal),
    shippingFee: toMoney(row.shippingFee),
    total: toMoney(row.total),
    shippingAddress: {
      recipientName: row.shipRecipientName,
      phone: row.shipPhone,
      province: row.shipProvince,
      district: row.shipDistrict,
      ward: row.shipWard,
      street: row.shipStreet,
    },
    note: row.note,
    items: row.items.map((item) => ({
      ...item,
      unitPrice: toMoney(item.unitPrice),
      lineTotal: toMoney(item.lineTotal),
    })),
    history: row.history,
    cancelledAt: row.cancelledAt,
    cancelReason: row.cancelReason,
    createdAt: row.createdAt,
  }
}

/** Đơn của khách, mới nhất trước (FR-ORD-08). */
export async function listMyOrders(
  userId: string,
  { page, limit }: OrderListQuery,
): Promise<Page<OrderSummary>> {
  const [total, rows] = await Promise.all([
    countOrders(userId),
    findOrderSummaries(userId, { offset: (page - 1) * limit, limit }),
  ])
  return toPage(rows.map(toOrderSummary), { page, limit }, total)
}

/**
 * Chi tiết một đơn của khách (FR-ORD-08, 11). Đơn của người khác trả 404 chứ không 403, để
 * không lộ việc mã đơn đó tồn tại (FR-ORD-09). Đơn đọc từ bản chụp nên sản phẩm đã ẩn vẫn
 * hiện bình thường (BR-13).
 */
export async function getMyOrder(userId: string, code: string): Promise<OrderDetail> {
  const row = await findOwnedOrderDetail(userId, code)
  if (row === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy đơn hàng.' })
  return toOrderDetail(row)
}

function toOrderSummary(row: OrderSummaryRow): OrderSummary {
  const [first] = row.items
  return {
    code: row.code,
    status: row.status,
    total: toMoney(row.total),
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    // Đơn luôn có ít nhất một dòng: đặt hàng từ chối giỏ rỗng (FR-ORD-07).
    firstItem: { productName: first?.productName ?? '', imageUrl: first?.imageUrl ?? null },
    createdAt: row.createdAt,
  }
}
