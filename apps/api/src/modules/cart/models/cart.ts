import { toMoney, type Money } from '../../../shared/models/money.ts'
import { effectivePrice } from '../../../shared/models/pricing.ts'
import {
  shippingFee,
  type ShippingFees,
  type ShippingMethod,
} from '../../../shared/models/shipping.ts'

/** BR-10: mỗi dòng 1–5, mỗi giỏ tối đa 20 dòng. */
export const MAX_LINE_QUANTITY = 5
export const MAX_CART_LINES = 20

/** Một dòng của giỏ tạm trong trình duyệt khách. */
export interface GuestLine {
  skuId: string
  quantity: number
}

export interface CartLineInput {
  quantity: number
  stock: number
  price: number
  salePrice: number | null
  /** Sản phẩm và phối màu đều đang bán (BR-13). */
  isActive: boolean
  /** Phối màu có đợt mở bán chưa kết thúc (FR-DROP-02). */
  dropOnly: boolean
}

/** Vì sao một dòng chưa đặt được (FR-CART-04). */
export type CartLineIssue = 'UNAVAILABLE' | 'DROP_ONLY' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK'

export interface PricedLine {
  unitPrice: Money
  lineTotal: Money
  issue: CartLineIssue | null
  /** Số lượng tối đa có thể đặt cho dòng này lúc này (FR-CART-03). */
  maxQuantity: number
}

export interface CartTotals {
  subtotal: Money
  shippingFee: Money
  total: Money
  /** Mọi dòng đều đặt được và giỏ không rỗng. */
  canCheckout: boolean
}

function lineIssue({ isActive, dropOnly, stock, quantity }: CartLineInput): CartLineIssue | null {
  if (!isActive) return 'UNAVAILABLE'
  if (dropOnly) return 'DROP_ONLY'
  if (stock <= 0) return 'OUT_OF_STOCK'
  if (stock < quantity) return 'INSUFFICIENT_STOCK'
  return null
}

/** Một dòng giỏ như đọc từ database: SKU kèm phối màu và sản phẩm của nó. */
export interface CartLineSource {
  quantity: number
  sku: {
    stock: number
    isActive: boolean
    colorway: {
      price: number
      salePrice: number | null
      isActive: boolean
      product: { isActive: boolean }
      drops: readonly { id: string }[]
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
    isActive: sku.isActive && colorway.isActive && colorway.product.isActive,
    dropOnly: colorway.drops.length > 0,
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
    maxQuantity:
      issue === 'UNAVAILABLE' || issue === 'DROP_ONLY'
        ? 0
        : Math.min(MAX_LINE_QUANTITY, Math.max(0, line.stock)),
  }
}

/**
 * Tổng của đơn nếu đặt toàn bộ các dòng (ORD-02). Khác `cartTotals` ở chỗ cộng mọi dòng:
 * dòng nào không đặt được thì đơn đã bị từ chối trước khi dùng tới con số này.
 */
export function orderTotals(
  lines: readonly Pick<PricedLine, 'lineTotal'>[],
  { fees, method }: { fees: ShippingFees; method: ShippingMethod },
): Omit<CartTotals, 'canCheckout'> {
  const subtotal = toMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0))
  const fee = shippingFee(subtotal, method, fees)
  return { subtotal, shippingFee: fee, total: toMoney(subtotal + fee) }
}

/**
 * Tạm tính gồm các dòng còn bán và còn hàng; dòng ngừng bán hay hết hàng không mua được
 * nên không cộng vào. Dòng không đủ hàng vẫn tính theo số khách chọn, kèm cảnh báo.
 */
export function cartTotals(lines: readonly PricedLine[], fees: ShippingFees): CartTotals {
  const counted = lines.filter((line) => line.issue === null || line.issue === 'INSUFFICIENT_STOCK')
  const subtotal = toMoney(counted.reduce((sum, line) => sum + line.lineTotal, 0))
  // Giỏ chưa chọn cách giao nên tính theo giao tiêu chuẩn
  const fee = shippingFee(subtotal, 'STANDARD', fees)
  return {
    subtotal,
    shippingFee: fee,
    total: toMoney(subtotal + fee),
    canCheckout: lines.length > 0 && lines.every((line) => line.issue === null),
  }
}
