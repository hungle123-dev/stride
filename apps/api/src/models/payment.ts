import { createHmac } from 'node:crypto'
import type { Money } from './money.ts'
import { VIETNAM_OFFSET_MS } from './vietnam-day.ts'

export type PaymentMethod = 'COD' | 'ONLINE'
export type PaymentStatus = 'UNPAID' | 'PAID'

/** BR-18: đơn ONLINE chỉ được xác nhận khi đã trả; đơn COD trả khi nhận hàng (BR-12). */
export function awaitsPayment(order: {
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
}): boolean {
  return order.paymentMethod === 'ONLINE' && order.paymentStatus !== 'PAID'
}

/** Một giao dịch cần mở trang thanh toán VNPay (FR-PAY-01, ADR-0013). */
export interface PaymentRequest {
  paymentId: string
  orderCode: string
  amount: Money
  /** Lúc tạo giao dịch; VNPay cần lại đúng giá trị này khi tra cứu (`querydr`). */
  createdAt: Date
  /** Hết hạn này VNPay từ chối thanh toán (BR-14). */
  expiresAt: Date
  /** Trang của Stride mà VNPay chuyển khách quay về; chỉ để hiển thị (BR-15). */
  returnUrl: string
  clientIp: string | null
}

export interface VnpayMerchant {
  paymentUrl: string
  tmnCode: string
  hashSecret: string
}

/** `vnp_TxnRef`: id giao dịch viết liền, vì VNPay chỉ nhận chữ và số. */
export function vnpayTxnRef(paymentId: string): string {
  return paymentId.replaceAll('-', '')
}

/** URL trang thanh toán VNPay 2.1.0, ký HMAC-SHA512: khách sửa số tiền trên URL thì VNPay từ chối. */
export function vnpayPaymentUrl(request: PaymentRequest, merchant: VnpayMerchant): string {
  const query = vnpayQuery({
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: merchant.tmnCode,
    // VNPay tính tiền theo đơn vị nhỏ nhất: 10.000 ₫ gửi là 1000000
    vnp_Amount: String(request.amount * 100),
    vnp_CurrCode: 'VND',
    vnp_TxnRef: vnpayTxnRef(request.paymentId),
    // VNPay yêu cầu tiếng Việt không dấu, không ký tự đặc biệt
    vnp_OrderInfo: `Thanh toan don ${request.orderCode}`,
    vnp_OrderType: 'other',
    vnp_Locale: 'vn',
    vnp_ReturnUrl: request.returnUrl,
    vnp_IpAddr: ipv4(request.clientIp),
    vnp_CreateDate: vnpayDate(request.createdAt),
    vnp_ExpireDate: vnpayDate(request.expiresAt),
  })
  return `${merchant.paymentUrl}?${query}&vnp_SecureHash=${vnpaySign(query, merchant.hashSecret)}`
}

/**
 * Chuỗi tham số như code mẫu của VNPay: xếp theo tên, mã hoá URL, khoảng trắng thành `+`. Cũng
 * là chuỗi được ký, nên phải giữ đúng từng ký tự.
 */
export function vnpayQuery(params: Record<string, string>): string {
  const encode = (value: string) => encodeURIComponent(value).replace(/%20/g, '+')
  return Object.keys(params)
    .toSorted()
    .map((name) => `${encode(name)}=${encode(params[name] ?? '')}`)
    .join('&')
}

export function vnpaySign(data: string, hashSecret: string): string {
  return createHmac('sha512', hashSecret).update(data).digest('hex')
}

/** `yyyyMMddHHmmss` theo giờ Việt Nam, như VNPay đòi ở `vnp_CreateDate`, `vnp_ExpireDate`. */
export function vnpayDate(date: Date): string {
  return new Date(date.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 19).replace(/\D/g, '')
}

/** VNPay nhận IPv4. Express cho `::1` hay `::ffff:1.2.3.4` khi chạy dual-stack. */
function ipv4(ip: string | null): string {
  if (ip === null || ip === '::1') return '127.0.0.1'
  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip
}
