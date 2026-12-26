import type { StockStatus } from '@/features/catalog/index.ts'
import { apiRequest } from '@/lib/api-client.ts'
import type { ProductCardData } from '@/types/api.ts'

/** BR-10; server cũng chặn, giao diện dùng để nói trước cho khách. */
export const MAX_LINE_QUANTITY = 5
export const MAX_CART_LINES = 20

export type CartLineIssue = 'UNAVAILABLE' | 'DROP_ONLY' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK'

export interface CartLine {
  skuId: string
  size: string
  quantity: number
  productName: string
  productSlug: string
  colorwayName: string
  styleCode: string
  image: { url: string; alt: string } | null
  unitPrice: number
  originalPrice: number | null
  lineTotal: number
  stockStatus: StockStatus
  issue: CartLineIssue | null
  maxQuantity: number
}

/** 05-api mục 4.4. */
export interface Cart {
  items: CartLine[]
  itemCount: number
  subtotal: number
  shippingFee: number
  total: number
  canCheckout: boolean
  /** Chỉ có ngay sau khi gộp giỏ tạm: dòng không vào được hoặc chỉ vào một phần (05-api mục 4.4). */
  adjustments?: { skuId: string; requested: number; added: number; reason: string }[]
  /** Chỉ ở giỏ tạm xem trước: SKU không còn tồn tại, cần bỏ khỏi giỏ tạm. */
  missing?: string[]
}

export type ShippingMethod = 'STANDARD' | 'EXPRESS'

/** Tổng của đơn nếu đặt bây giờ (05-api mục 4.5). */
export interface Quote {
  shippingMethod: ShippingMethod
  promoCode: string | null
  subtotal: number
  discount: number
  shippingFee: number
  total: number
  shippingOptions: { method: ShippingMethod; fee: number; minDays: number; maxDays: number }[]
}

export function fetchQuote(
  shippingMethod: ShippingMethod,
  promoCode: string,
  signal?: AbortSignal,
): Promise<Quote> {
  const body = { shippingMethod, ...(promoCode !== '' && { promoCode }) }
  return apiRequest<Quote>('/checkout/quote', { method: 'POST', body, signal })
}

/** Giá giỏ tạm của khách chưa đăng nhập (FR-CART-07); không ghi gì. */
export function previewCart(
  items: readonly { skuId: string; quantity: number }[],
  signal?: AbortSignal,
): Promise<Cart> {
  return apiRequest<Cart>('/cart/preview', { method: 'POST', body: { items }, signal })
}

export function fetchPairings(slugs: string, signal?: AbortSignal) {
  return apiRequest<{ data: ProductCardData[] }>(`/products/pairings?for=${slugs}&limit=2`, {
    signal,
  })
}

export function fetchCart(signal?: AbortSignal): Promise<Cart> {
  return apiRequest<Cart>('/cart', { signal })
}

/** Đặt số lượng (không cộng dồn): gửi lại cùng số lượng cho cùng kết quả. */
export function setCartItem(skuId: string, quantity: number): Promise<Cart> {
  return apiRequest<Cart>(`/cart/items/${encodeURIComponent(skuId)}`, {
    method: 'PUT',
    body: { quantity },
  })
}

/** Gộp giỏ tạm vào giỏ server (FR-CART-06); gửi lại cùng `mergeId` thì không cộng thêm. */
export function mergeCart(
  items: readonly { skuId: string; quantity: number }[],
  mergeId: string,
): Promise<Cart> {
  return apiRequest<Cart>('/cart/merge', { method: 'POST', body: { items, mergeId } })
}

export function deleteCartItem(skuId: string): Promise<void> {
  return apiRequest<void>(`/cart/items/${encodeURIComponent(skuId)}`, { method: 'DELETE' })
}

export function deleteCart(): Promise<void> {
  return apiRequest<void>('/cart', { method: 'DELETE' })
}
