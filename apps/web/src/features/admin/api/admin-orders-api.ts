import type { OrderDetail, OrderStatus } from '@/features/orders/index.ts'
import { apiRequest, type Paged } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Đơn hàng"
interface Customer {
  email: string
  fullName: string
}

export interface AdminOrderSummary {
  code: string
  status: OrderStatus
  paymentMethod: OrderDetail['paymentMethod']
  paymentStatus: OrderDetail['paymentStatus']
  total: number
  itemCount: number
  customer: Customer
  createdAt: string
  /** BR-27: còn tiền phải hoàn cho khách */
  needsRefund: boolean
  /** FR-PAY-09: có khoản VNPay nghi ngờ, chưa có kết quả cuối */
  suspectedCharge: boolean
}

export interface AdminPayment {
  id: string
  amount: number
  /** Mã giao dịch ở VNPay, để tìm khi hoàn tay */
  gatewayTransactionNo: string | null
  createdAt: string
  refundedAt: string | null
  needsRefund: boolean
}

export interface AdminOrderDetail extends OrderDetail {
  /** Gửi lại khi chuyển trạng thái (FR-ADM-07) */
  version: number
  customer: Customer
  /** Trạng thái chuyển tới được theo SRS mục 3.1, để web không phải chép bảng */
  allowedTransitions: OrderStatus[]
  needsRefund: boolean
  /** VNPay đã trừ tiền nhưng nghi ngờ, chưa có kết quả cuối */
  suspectedCharge: boolean
  suspectPayments: Pick<AdminPayment, 'id' | 'amount' | 'createdAt'>[]
  /** Tiền đã hoàn qua yêu cầu đổi trả */
  returnRefunded: number
  /** Các khoản đã thu */
  payments: AdminPayment[]
}

/** Bộ lọc trên URL; chuỗi rỗng là không lọc. `from`, `to` là ngày giờ Việt Nam, có cả `to`. */
export interface AdminOrderFilters {
  status: string
  from: string
  to: string
  q: string
  /** `true`: chỉ đơn đã huỷ mà đã thu tiền (BR-17) */
  needsRefund: string
  /** `true`: chỉ đơn có khoản đang bị VNPay nghi ngờ (FR-PAY-09) */
  underReview: string
  /** `newest` (mặc định, để trống), `oldest`, `total_desc`, `total_asc` */
  sort: string
  page: number
}

const ADMIN_ORDERS_PER_PAGE = 20

export function fetchAdminOrders(
  { page, ...filters }: AdminOrderFilters,
  signal?: AbortSignal,
  limit = ADMIN_ORDERS_PER_PAGE,
): Promise<Paged<AdminOrderSummary>> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  for (const [key, value] of Object.entries(filters)) if (value !== '') params.set(key, value)
  return apiRequest(`/admin/orders?${params}`, { signal })
}

export function fetchAdminOrder(code: string, signal?: AbortSignal): Promise<AdminOrderDetail> {
  return apiRequest(`/admin/orders/${encodeURIComponent(code)}`, { signal })
}

export interface TransitionInput {
  to: OrderStatus
  reason?: string
  trackingCode?: string
  carrier?: string
  /** Giao thất bại: false khi hàng không về kho */
  restock?: boolean
}

export function transitionOrder(
  code: string,
  input: TransitionInput & { version: number },
): Promise<AdminOrderDetail> {
  return apiRequest(`/admin/orders/${encodeURIComponent(code)}/transitions`, {
    method: 'POST',
    body: input,
  })
}

export function updateTrackingCode(
  code: string,
  input: { trackingCode: string; carrier?: string; version: number },
): Promise<AdminOrderDetail> {
  return apiRequest(`/admin/orders/${encodeURIComponent(code)}/tracking`, {
    method: 'PATCH',
    body: input,
  })
}

export function recordRefund(code: string, paymentId: string): Promise<AdminOrderDetail> {
  const path = `/admin/orders/${encodeURIComponent(code)}/payments/${paymentId}/refund`
  return apiRequest(path, { method: 'POST' })
}

/** Kết quả nhân viên đọc được ở trang của VNPay. */
export type PaymentReview = { charged: true; transactionNo: string } | { charged: false }

export function reviewPayment(
  code: string,
  paymentId: string,
  review: PaymentReview,
): Promise<AdminOrderDetail> {
  const path = `/admin/orders/${encodeURIComponent(code)}/payments/${paymentId}/review`
  return apiRequest(path, { method: 'POST', body: review })
}
