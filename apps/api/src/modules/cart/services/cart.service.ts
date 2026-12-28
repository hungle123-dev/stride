import { SHIPPING_FEES } from '../../../config.ts'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { toMoney, type Money } from '../../../shared/models/money.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { stockStatus, type StockStatus } from '../../catalog/index.ts'
import { planCartMerge, type GuestLine, type MergeAdjustment } from '../models/cart-merge.ts'
import {
  cartTotals,
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  priceLine,
  toCartLineInput,
  type CartLineIssue,
  type CartTotals,
} from '../models/cart.ts'
import {
  claimCartMerge,
  deleteCartLine,
  deleteCartLines,
  findCartLines,
  findCartLineState,
  findCartQuantities,
  findLineSkus,
  findSkuForCart,
  findSkusForCart,
  upsertCart,
  upsertCartLine,
  type CartLineRow,
} from '../repositories/cart.repository.ts'

// Đặt hàng đọc giỏ rồi xoá các dòng đã đặt, trong transaction của nó
export {
  deleteOrderedLines,
  findCartLines,
  findLineSkus,
  type CartLineRow,
} from '../repositories/cart.repository.ts'

const DROP_ONLY_DETAIL = 'Sản phẩm này chỉ bán theo đợt mở bán, không bỏ giỏ được.'

export interface CartLine {
  skuId: string
  size: string
  quantity: number
  productName: string
  productSlug: string
  colorwayName: string
  styleCode: string
  image: { url: string; alt: string } | null
  unitPrice: Money
  /** Giá gốc khi đang sale, để hiện giá gạch. */
  originalPrice: Money | null
  lineTotal: Money
  stockStatus: StockStatus
  issue: CartLineIssue | null
  maxQuantity: number
}

export interface Cart extends CartTotals {
  items: CartLine[]
  /** Tổng số món, cho biểu tượng giỏ trên header. */
  itemCount: number
}

function toCartLine(row: CartLineRow): CartLine {
  const { quantity, sku } = row
  const { colorway } = sku
  const priced = priceLine(toCartLineInput(row))
  return {
    skuId: sku.id,
    size: sku.size,
    quantity,
    productName: colorway.product.name,
    productSlug: colorway.product.slug,
    colorwayName: colorway.name,
    styleCode: colorway.styleCode,
    image: colorway.images[0] ?? null,
    originalPrice: colorway.salePrice === null ? null : toMoney(colorway.price),
    // Chỉ trạng thái kho, không số tồn (FR-CAT-08)
    stockStatus: stockStatus(sku.stock),
    ...priced,
  }
}

/** FR-CART-01, 04: giỏ của khách với giá hiện tại; chưa có giỏ thì trả giỏ rỗng. */
export async function getCart(userId: string, now: Date, db?: Db): Promise<Cart> {
  return toCart(await findCartLines(userId, now, db))
}

export interface CartPreview extends Cart {
  /** SKU của giỏ tạm không còn trong database; web bỏ khỏi giỏ tạm */
  missing: string[]
}

/**
 * FR-CART-07: giỏ tạm của khách chưa đăng nhập, tính bằng giá hiện tại như giỏ thật, để web
 * không tự tính tiền (BR-06). Không ghi gì.
 */
export async function previewCart(items: readonly GuestLine[], now: Date): Promise<CartPreview> {
  for (const item of items) assertQuantity(item.quantity)
  const skus = new Map(
    (
      await findLineSkus(
        items.map((item) => item.skuId),
        now,
      )
    ).map((sku) => [sku.id, sku]),
  )
  const rows: CartLineRow[] = []
  const missing: string[] = []
  for (const { skuId, quantity } of items) {
    const sku = skus.get(skuId)
    if (sku === undefined) missing.push(skuId)
    else rows.push({ quantity, sku })
  }
  return { ...toCart(rows), missing }
}

function toCart(rows: CartLineRow[]): Cart {
  const items = rows.map(toCartLine)
  return {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    ...cartTotals(items, SHIPPING_FEES),
  }
}

/** BR-10: kiểm trước khi mở transaction, vì không cần đọc gì từ database. */
function assertQuantity(quantity: number): void {
  if (quantity < 1 || quantity > MAX_LINE_QUANTITY) {
    throw new AppError('INVALID_QUANTITY', {
      detail: `Số lượng mỗi sản phẩm từ 1 tới ${MAX_LINE_QUANTITY}.`,
    })
  }
}

/**
 * FR-CART-02, 03: đặt số lượng cho một SKU (tạo dòng hoặc thay số lượng, gửi lại cho cùng kết
 * quả). Chạy trong khoá dòng user nên hai request thêm cùng lúc không vượt được 20 dòng.
 * Thêm vào giỏ không giữ hàng (BR-04): tồn kho chỉ được kiểm, không bị trừ.
 */
export async function setCartItem({
  userId,
  skuId,
  quantity,
  now,
}: {
  userId: string
  skuId: string
  quantity: number
  now: Date
}): Promise<Cart> {
  assertQuantity(quantity)
  return withUserLock(userId, async (tx) => {
    const sku = await findSkuForCart(skuId, now, tx)
    if (sku === null) throw notFound('sản phẩm')
    if (!sku.isActive) {
      throw new AppError('ITEM_UNAVAILABLE', { detail: 'Sản phẩm này đã ngừng bán.' })
    }
    if (sku.dropOnly) throw new AppError('DROP_ONLY', { detail: DROP_ONLY_DETAIL })
    if (quantity > sku.stock) {
      const maxQuantity = Math.min(MAX_LINE_QUANTITY, Math.max(0, sku.stock))
      throw new AppError('INSUFFICIENT_STOCK', {
        detail: maxQuantity === 0 ? 'Size này đã hết hàng.' : `Chỉ còn ${maxQuantity} sản phẩm.`,
        errors: [{ skuId, maxQuantity }],
      })
    }
    const cartId = await upsertCart(userId, tx)
    const { lines, hasLine } = await findCartLineState(cartId, skuId, tx)
    if (!hasLine && lines >= MAX_CART_LINES) {
      throw new AppError('CART_FULL', { detail: `Giỏ hàng có tối đa ${MAX_CART_LINES} sản phẩm.` })
    }
    await upsertCartLine(cartId, skuId, quantity, tx)
    return getCart(userId, now, tx)
  })
}

export interface MergedCart extends Cart {
  /** Dòng của giỏ tạm không vào giỏ, hoặc chỉ vào một phần, kèm lý do. */
  adjustments: MergeAdjustment[]
}

/**
 * FR-CART-06: gộp giỏ tạm của trình duyệt vào giỏ server lúc khách đăng nhập. Gửi lại cùng
 * `mergeId` (mất phản hồi) thì chỉ trả giỏ; không có `mergeId` thì lần nào cũng cộng.
 * Khoá dòng user như setCartItem, để gộp cùng lúc với thêm vào giỏ không vượt 20 dòng.
 */
export async function mergeCart({
  userId,
  items,
  mergeId,
  now,
}: {
  userId: string
  items: readonly GuestLine[]
  mergeId?: string | undefined
  now: Date
}): Promise<MergedCart> {
  // Không kiểm 1–5 ở đây: planCartMerge cắt dòng quá giới hạn, một dòng sai không làm mất cả giỏ
  return withUserLock(userId, async (tx) => {
    const cartId = await upsertCart(userId, tx)
    if (mergeId !== undefined && !(await claimCartMerge(cartId, mergeId, tx))) {
      return { ...(await getCart(userId, now, tx)), adjustments: [] }
    }
    const skuIds = items.map((item) => item.skuId)
    const [current, skus] = await Promise.all([
      findCartQuantities(cartId, tx),
      findSkusForCart(skuIds, now, tx),
    ])
    const plan = planCartMerge(items, current, skus)
    for (const line of plan.writes) await upsertCartLine(cartId, line.skuId, line.quantity, tx)
    return { ...(await getCart(userId, now, tx)), adjustments: plan.adjustments }
  })
}

/** FR-CART-05: không có dòng đó cũng coi như đã xoá. */
export async function deleteCartItem(userId: string, skuId: string): Promise<void> {
  await deleteCartLine(userId, skuId)
}

export async function deleteCart(userId: string): Promise<void> {
  await deleteCartLines(userId)
}
