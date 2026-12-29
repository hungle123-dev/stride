import type { ShippingMethod } from '@/features/cart/index.ts'
import { apiRequest, type Paged } from '@/lib/api-client.ts'
import type { CARRIER_LABELS } from '@/utils/labels.ts'

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED'

interface OrderItem {
  skuId: string
  productSlug: string
  productName: string
  colorwayName: string
  styleCode: string
  size: string
  imageUrl: string | null
  unitPrice: number
  quantity: number
  lineTotal: number
}

/** 05-api mục 4.5: phản hồi của đặt hàng, xem đơn và huỷ đơn. */
export type CarrierCode = keyof typeof CARRIER_LABELS

export interface OrderDetail {
  refundStatus?: 'PENDING' | 'RECORDED' | null
  /** Lần trả online mới nhất bị VNPay báo không thành */
  lastPaymentFailed?: boolean
  paymentUnderReview?: boolean
  code: string
  status: OrderStatus
  paymentMethod: 'COD' | 'ONLINE'
  paymentStatus: 'UNPAID' | 'PAID'
  /** Đơn online còn chờ trả: hạn trả (BR-14) */
  paymentDueAt: string | null
  subtotal: number
  discount: number
  promoCode: string | null
  shippingMethod: ShippingMethod
  shippingFee: number
  total: number
  shippingAddress: {
    recipientName: string
    phone: string
    province: string
    district: string
    ward: string
    street: string
  }
  note: string | null
  items: OrderItem[]
  history: {
    fromStatus: OrderStatus | null
    toStatus: OrderStatus
    reason: string | null
    createdAt: string
    /** Người thao tác; chỉ API quản trị trả. */
    actor?: string | null
  }[]
  cancelledAt: string | null
  cancelReason: string | null
  trackingCode: string | null
  carrier: { code: CarrierCode; name: string; trackingUrl: string } | null
  createdAt: string
}

export interface PlaceOrderInput {
  addressId: string
  note?: string
  /** Tổng khách đang thấy; server tính lại và từ chối nếu khác (BR-06). */
  expectedTotal: number
  expectedLines: { skuId: string; quantity: number; unitPrice: number }[]
  paymentMethod: OrderDetail['paymentMethod']
  shippingMethod: ShippingMethod
  promoCode?: string
}

/** Đặt hàng và thanh toán lại trả thêm trang VNPay của giao dịch đang chờ; đơn COD là null. */
export type OrderWithPaymentUrl = OrderDetail & { paymentUrl: string | null }

/**
 * Cùng `idempotencyKey` thì server trả lại đúng đơn đã tạo (FR-ORD-04), nên gửi lại sau lỗi
 * mạng không sinh đơn thứ hai.
 */
export function placeOrder(
  input: PlaceOrderInput,
  idempotencyKey: string,
): Promise<OrderWithPaymentUrl> {
  return apiRequest<OrderWithPaymentUrl>('/orders', {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export function fetchOrder(code: string, signal?: AbortSignal): Promise<OrderDetail> {
  return apiRequest<OrderDetail>(`/orders/${encodeURIComponent(code)}`, { signal })
}

/** Một dòng trong "Đơn của tôi" (05-api mục 4.5). */
export interface OrderSummary {
  code: string
  status: OrderStatus
  paymentMethod: OrderDetail['paymentMethod']
  paymentStatus: OrderDetail['paymentStatus']
  paymentDueAt: string | null
  total: number
  itemCount: number
  firstItem: { productName: string; imageUrl: string | null }
  createdAt: string
}

/** 10 đơn một trang: danh sách đơn ngắn hơn danh sách sản phẩm. */
const ORDERS_PER_PAGE = 10

export function fetchOrders(page: number, signal?: AbortSignal): Promise<Paged<OrderSummary>> {
  return apiRequest<Paged<OrderSummary>>(`/orders?page=${page}&limit=${ORDERS_PER_PAGE}`, {
    signal,
  })
}

/** Chỉ huỷ được đơn PENDING (BR-08); server trả lại đơn đã huỷ. */
export function cancelOrder(code: string, reason: string): Promise<OrderDetail> {
  return apiRequest<OrderDetail>(`/orders/${encodeURIComponent(code)}/cancellation`, {
    method: 'POST',
    body: reason === '' ? {} : { reason },
  })
}

/** Mở giao dịch mới cho đơn online chưa trả (FR-PAY-05); giao dịch cũ hết hiệu lực. */
export function retryPayment(code: string): Promise<OrderWithPaymentUrl> {
  return apiRequest<OrderWithPaymentUrl>(`/orders/${encodeURIComponent(code)}/payments`, {
    method: 'POST',
  })
}
