import { config } from '../config.ts'
import { cartTotals, priceLine, type CartLineIssue, type CartTotals } from '../models/cart.ts'
import { toMoney, type Money } from '../models/money.ts'
import { stockStatus, type StockStatus } from '../models/stock-status.ts'
import { findCartLines, type CartLineRow } from '../repositories/cart.repository.ts'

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

const SHIPPING = {
  fee: toMoney(config.SHIPPING_FEE),
  freeFrom: toMoney(config.FREE_SHIPPING_THRESHOLD),
}

function toCartLine({ quantity, sku }: CartLineRow): CartLine {
  const { colorway } = sku
  const priced = priceLine({
    quantity,
    stock: sku.stock,
    price: colorway.price,
    salePrice: colorway.salePrice,
    isActive: colorway.isActive && colorway.product.isActive,
  })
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
    ...cartTotals(items, SHIPPING),
  }
}
