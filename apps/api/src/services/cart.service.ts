import { config } from '../config.ts'
import {
  cartTotals,
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  priceLine,
  type CartLineIssue,
  type CartTotals,
} from '../models/cart.ts'
import { toMoney, type Money } from '../models/money.ts'
import { stockStatus, type StockStatus } from '../models/stock-status.ts'
import {
  cartLineState,
  deleteCartLine,
  deleteCartLines,
  ensureCart,
  findCartLines,
  findSkuForCart,
  upsertCartLine,
  type CartLineRow,
} from '../repositories/cart.repository.ts'
import { AppError } from '../utils/app-error.ts'
import { withUserLock } from './user-lock.service.ts'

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

/** BR-07, lấy từ cấu hình; đơn hàng (ORD-02) dùng cùng quy tắc. */
export const SHIPPING_RULE = {
  fee: toMoney(config.SHIPPING_FEE),
  freeFrom: toMoney(config.FREE_SHIPPING_THRESHOLD),
}

/** Dữ liệu một dòng cho model tính giá (models/cart.ts). */
export function lineInput({ quantity, sku }: CartLineRow) {
  const { colorway } = sku
  return {
    quantity,
    stock: sku.stock,
    price: colorway.price,
    salePrice: colorway.salePrice,
    isActive: colorway.isActive && colorway.product.isActive,
  }
}

function toCartLine(row: CartLineRow): CartLine {
  const { quantity, sku } = row
  const { colorway } = sku
  const priced = priceLine(lineInput(row))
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
export async function getCart(userId: string): Promise<Cart> {
  const items = (await findCartLines(userId)).map(toCartLine)
  return {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    ...cartTotals(items, SHIPPING_RULE),
  }
}

/** BR-10: kiểm trước khi mở transaction, vì không cần đọc gì từ database. */
function assertQuantity(quantity: number): void {
  if (quantity < 1 || quantity > MAX_LINE_QUANTITY) {
    throw new AppError('INVALID_QUANTITY', 422, {
      detail: `Số lượng mỗi sản phẩm từ 1 tới ${MAX_LINE_QUANTITY}`,
    })
  }
}

/**
 * FR-CART-02, 03: đặt số lượng cho một SKU (tạo dòng hoặc thay số lượng, gửi lại cho cùng kết
 * quả). Chạy trong khoá dòng user nên hai request thêm cùng lúc không vượt được 20 dòng.
 * Thêm vào giỏ không giữ hàng (BR-04): tồn kho chỉ được kiểm, không bị trừ.
 */
export async function setCartItem(userId: string, skuId: string, quantity: number): Promise<Cart> {
  assertQuantity(quantity)
  await withUserLock(userId, async (tx) => {
    const sku = await findSkuForCart(skuId, tx)
    if (sku === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy sản phẩm' })
    if (!sku.isActive) {
      throw new AppError('ITEM_UNAVAILABLE', 422, { detail: 'Sản phẩm này đã ngừng bán' })
    }
    if (quantity > sku.stock) {
      const maxQuantity = Math.min(MAX_LINE_QUANTITY, Math.max(0, sku.stock))
      throw new AppError('INSUFFICIENT_STOCK', 409, {
        detail: maxQuantity === 0 ? 'Size này đã hết hàng' : `Chỉ còn ${maxQuantity} sản phẩm`,
        errors: [{ skuId, maxQuantity }],
      })
    }
    const cartId = await ensureCart(userId, tx)
    const { lines, hasLine } = await cartLineState(cartId, skuId, tx)
    if (!hasLine && lines >= MAX_CART_LINES) {
      throw new AppError('CART_FULL', 422, { detail: `Giỏ hàng tối đa ${MAX_CART_LINES} sản phẩm` })
    }
    await upsertCartLine(cartId, skuId, quantity, tx)
  })
  return getCart(userId)
}

/** FR-CART-05: không có dòng đó cũng coi như đã xoá. */
export async function removeCartItem(userId: string, skuId: string): Promise<void> {
  await deleteCartLine(userId, skuId)
}

export async function clearCart(userId: string): Promise<void> {
  await deleteCartLines(userId)
}
