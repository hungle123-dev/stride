import { createHmac } from 'node:crypto'
import type { Money } from './money.ts'

export type PaymentMethod = 'COD' | 'ONLINE'
export type PaymentStatus = 'UNPAID' | 'PAID'

/** BR-18: đơn ONLINE chỉ được xác nhận khi đã trả; đơn COD trả khi nhận hàng (BR-12). */
export function awaitsPayment(order: {
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
}): boolean {
  return order.paymentMethod === 'ONLINE' && order.paymentStatus !== 'PAID'
}

/** Những gì cổng cần để mở trang thanh toán cho một giao dịch (FR-PAY-01). */
export interface PaymentRequest {
  paymentId: string
  orderCode: string
  amount: Money
  /** Hết hạn này cổng từ chối thanh toán (BR-14). */
  expiresAt: Date
  /** Trang của Stride mà cổng chuyển khách quay về; chỉ để hiển thị (BR-15). */
  returnUrl: string
}

/**
 * URL trang thanh toán của cổng, ký HMAC-SHA256 như các cổng thật ở Việt Nam: cổng tính lại chữ
 * ký với khoá chung, nên khách sửa số tiền hay mã giao dịch trên URL thì cổng từ chối (ADR-0012).
 */
export function paymentUrl(gatewayUrl: string, request: PaymentRequest, secret: string): string {
  const params = paymentParams(request)
  params.set('signature', signParams(params, secret))
  const url = new URL('/pay', gatewayUrl)
  url.search = params.toString()
  return url.href
}

function paymentParams(request: PaymentRequest): URLSearchParams {
  return new URLSearchParams({
    paymentId: request.paymentId,
    orderCode: request.orderCode,
    amount: String(request.amount),
    expiresAt: request.expiresAt.toISOString(),
    returnUrl: request.returnUrl,
  })
}

/** Chuỗi được ký: các tham số xếp theo tên, dạng `tên=giá trị` nối bằng `&`, chưa mã hoá URL. */
function signParams(params: URLSearchParams, secret: string): string {
  const canonical = [...params.entries()]
    .filter(([name]) => name !== 'signature')
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, value]) => `${name}=${value}`)
    .join('&')
  return createHmac('sha256', secret).update(canonical).digest('hex')
}
