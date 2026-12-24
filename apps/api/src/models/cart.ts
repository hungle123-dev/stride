import { toMoney, type Money } from './money.ts'
import { effectivePrice } from './pricing.ts'

/** BR-10: mỗi dòng 1–5, mỗi giỏ tối đa 20 dòng. */
export const MAX_LINE_QUANTITY = 5
export const MAX_CART_LINES = 20

export interface CartLineInput {
  quantity: number
  stock: number
  price: number
  salePrice: number | null
  /** Sản phẩm và phối màu đều đang bán (BR-13). */
  isActive: boolean
}

/** Vì sao một dòng chưa đặt được (FR-CART-04). */
export type CartLineIssue = 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK'

export interface PricedLine {
  unitPrice: Money
  lineTotal: Money
  issue: CartLineIssue | null
  /** Số lượng tối đa có thể đặt cho dòng này lúc này (FR-CART-03). */
  maxQuantity: number
}

export interface ShippingRule {
  fee: Money
  freeFrom: Money
}

export interface CartTotals {
  subtotal: Money
  shippingFee: Money
  total: Money
  /** Mọi dòng đều đặt được và giỏ không rỗng. */
  canCheckout: boolean
}

function lineIssue({ isActive, stock, quantity }: CartLineInput): CartLineIssue | null {
  if (!isActive) return 'UNAVAILABLE'
  if (stock <= 0) return 'OUT_OF_STOCK'
  if (stock < quantity) return 'INSUFFICIENT_STOCK'
  return null
}

/** BR-07: phí và ngưỡng miễn phí là cấu hình, service đọc rồi truyền vào. */
export function shippingRule(fee: number, freeFrom: number): ShippingRule {
  return { fee: toMoney(fee), freeFrom: toMoney(freeFrom) }
}

/** Một dòng giỏ như đọc từ database: SKU kèm phối màu và sản phẩm của nó. */
export interface CartLineSource {
  quantity: number
  sku: {
    stock: number
    colorway: {
      price: number
      salePrice: number | null
      isActive: boolean
      product: { isActive: boolean }
    }
  }
}

/** Dữ liệu một dòng cho `priceLine`; giỏ và đơn hàng (ORD-02) dùng chung. */
export function toCartLineInput({ quantity, sku }: CartLineSource): CartLineInput {
  const { colorway } = sku
  return {
    quantity,
    stock: sku.stock,
    price: colorway.price,
    salePrice: colorway.salePrice,
    isActive: colorway.isActive && colorway.product.isActive,
  }
}

/** Giá hiện tại của một dòng: giỏ không lưu giá, nên đổi giá là giỏ đổi theo. */
export function priceLine(line: CartLineInput): PricedLine {
  const unitPrice = effectivePrice(line)
  const issue = lineIssue(line)
  return {
    unitPrice,
    lineTotal: toMoney(unitPrice * line.quantity),
    issue,
    maxQuantity: issue === 'UNAVAILABLE' ? 0 : Math.min(MAX_LINE_QUANTITY, Math.max(0, line.stock)),
  }
}

/** BR-07: phí cố định, miễn phí từ ngưỡng; giỏ rỗng thì không có phí. */
export function shippingFee(subtotal: Money, rule: ShippingRule): Money {
  if (subtotal === 0 || subtotal >= rule.freeFrom) return toMoney(0)
  return rule.fee
}

/**
 * Tổng của đơn nếu đặt toàn bộ các dòng (ORD-02). Khác `cartTotals` ở chỗ cộng mọi dòng:
 * dòng nào không đặt được thì đơn đã bị từ chối trước khi dùng tới con số này.
 */
export function orderTotals(
  lines: readonly Pick<PricedLine, 'lineTotal'>[],
  rule: ShippingRule,
): Omit<CartTotals, 'canCheckout'> {
  const subtotal = toMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0))
  const fee = shippingFee(subtotal, rule)
  return { subtotal, shippingFee: fee, total: toMoney(subtotal + fee) }
}

/**
 * Tạm tính gồm các dòng còn bán và còn hàng; dòng ngừng bán hay hết hàng không mua được
 * nên không cộng vào. Dòng không đủ hàng vẫn tính theo số khách chọn, kèm cảnh báo.
 */
export function cartTotals(lines: readonly PricedLine[], rule: ShippingRule): CartTotals {
  const counted = lines.filter((line) => line.issue === null || line.issue === 'INSUFFICIENT_STOCK')
  const subtotal = toMoney(counted.reduce((sum, line) => sum + line.lineTotal, 0))
  const fee = shippingFee(subtotal, rule)
  return {
    subtotal,
    shippingFee: fee,
    total: toMoney(subtotal + fee),
    canCheckout: lines.length > 0 && lines.every((line) => line.issue === null),
  }
}
