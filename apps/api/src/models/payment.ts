import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Money } from './money.ts'
import type { OrderStatus } from './order-status.ts'
import { VIETNAM_OFFSET_MS } from './vietnam-day.ts'

export type PaymentMethod = 'COD' | 'ONLINE'
export type PaymentStatus = 'UNPAID' | 'PAID'
export type PaymentTransactionStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED'
/** Kết quả cổng báo cho một giao dịch. */
export type GatewayOutcome = 'SUCCEEDED' | 'FAILED'

/** BR-18: đơn ONLINE chỉ được xác nhận khi đã trả; đơn COD trả khi nhận hàng (BR-12). */
export function awaitsPayment(order: {
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
}): boolean {
  return order.paymentMethod === 'ONLINE' && order.paymentStatus !== 'PAID'
}

/** Hạn trả của đơn online còn chờ trả (BR-14), để web đếm ngược; đơn khác không có hạn. */
export function paymentDueAt(
  order: {
    status: OrderStatus
    paymentMethod: PaymentMethod
    paymentStatus: PaymentStatus
    createdAt: Date
  },
  ttlMs: number,
): Date | null {
  if (order.status !== 'PENDING' || !awaitsPayment(order)) return null
  return new Date(order.createdAt.getTime() + ttlMs)
}

/**
 * FR-PAY-05: chỉ thanh toán lại được đơn online còn chờ, chưa trả và còn hạn (BR-14); đơn quá hạn
 * sắp bị job huỷ, mở giao dịch mới chỉ làm khách trả tiền cho một đơn sẽ huỷ.
 */
export function canRetryPayment(
  order: {
    status: OrderStatus
    paymentMethod: PaymentMethod
    paymentStatus: PaymentStatus
    createdAt: Date
  },
  now: Date,
  ttlMs: number,
): boolean {
  const inTime = now.getTime() < order.createdAt.getTime() + ttlMs
  return order.status === 'PENDING' && awaitsPayment(order) && inTime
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

/** VNPay tính tiền theo đơn vị nhỏ nhất: 10.000 ₫ là `1000000`. */
export function vnpayAmount(amount: Money): string {
  return String(amount * 100)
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
    vnp_Amount: vnpayAmount(request.amount),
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

/**
 * SRS mục 3.2: giao dịch đang chờ nhận mọi kết quả; giao dịch đã hết hạn chỉ nhận "thành công"
 * (tiền về trễ, BR-17). Mọi chuyển khác bị bỏ qua, nên cổng gửi lại hay gửi sai thứ tự không
 * làm sai trạng thái.
 */
export function canSettle(from: PaymentTransactionStatus, outcome: GatewayOutcome): boolean {
  return from === 'PENDING' || (from === 'EXPIRED' && outcome === 'SUCCEEDED')
}

/** Chữ ký của IPN (hay URL quay về): ký lại mọi tham số `vnp_*` trừ chính chữ ký rồi so. */
export function vnpaySignatureValid(params: Record<string, string>, hashSecret: string): boolean {
  const { vnp_SecureHash: received = '', vnp_SecureHashType: _type, ...signed } = params
  const expected = Buffer.from(vnpaySign(vnpayQuery(signed), hashSecret))
  const actual = Buffer.from(received.toLowerCase())
  // So thời gian hằng để không lộ chữ ký đúng qua thời gian phản hồi
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** Id giao dịch từ `vnp_TxnRef`; không đúng dạng thì không có giao dịch nào như vậy. */
export function paymentIdFromTxnRef(txnRef: string): string | null {
  const match = /^([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/.exec(txnRef)
  return match === null ? null : match.slice(1).join('-')
}

/** Kết quả cổng báo, qua IPN hay `querydr`, đủ để ghi nhận một giao dịch. */
export interface GatewayResult {
  /** `vnp_Amount` như VNPay gửi, để so với số tiền của giao dịch (BR-16) */
  vnpAmount: string
  outcome: GatewayOutcome
  transactionNo: string | null
}

/** ADR-0013: chỉ thành công khi cả mã phản hồi lẫn trạng thái giao dịch là `00`. */
export function vnpayOutcome(params: Record<string, string>): GatewayOutcome {
  const paid = params['vnp_ResponseCode'] === '00' && params['vnp_TransactionStatus'] === '00'
  return paid ? 'SUCCEEDED' : 'FAILED'
}

export type VnpayIpnCode = '00' | '01' | '02' | '04' | '97'

// Câu trả lời VNPay mong đợi cho từng mã; VNPay đọc `RspCode`, `Message` chỉ để người xem
const IPN_MESSAGES: Record<VnpayIpnCode, string> = {
  '00': 'Confirm Success',
  '01': 'Order not found',
  '02': 'Order already confirmed',
  '04': 'Invalid amount',
  '97': 'Invalid signature',
}

export function vnpayIpnReply(code: VnpayIpnCode): { RspCode: VnpayIpnCode; Message: string } {
  return { RspCode: code, Message: IPN_MESSAGES[code] }
}

export interface QuerydrInput {
  paymentId: string
  orderCode: string
  /** Lúc tạo giao dịch: VNPay tìm giao dịch theo `vnp_TxnRef` và ngày này */
  paymentCreatedAt: Date
  /** Mã của lần tra cứu, không được lặp trong ngày */
  requestId: string
  now: Date
  serverIp: string
}

/** Body `querydr` (FR-PAY-06); chữ ký trên các trường nối bằng `|` theo thứ tự VNPay quy định. */
export function vnpayQuerydrRequest(
  input: QuerydrInput,
  merchant: Pick<VnpayMerchant, 'tmnCode' | 'hashSecret'>,
): Record<string, string> {
  const body = {
    vnp_RequestId: input.requestId,
    vnp_Version: '2.1.0',
    vnp_Command: 'querydr',
    vnp_TmnCode: merchant.tmnCode,
    vnp_TxnRef: vnpayTxnRef(input.paymentId),
    vnp_TransactionDate: vnpayDate(input.paymentCreatedAt),
    vnp_CreateDate: vnpayDate(input.now),
    vnp_IpAddr: input.serverIp,
    vnp_OrderInfo: `Tra cuu don ${input.orderCode}`,
  }
  // Thứ tự khai báo ở trên chính là thứ tự ký
  const data = Object.values(body).join('|')
  return { ...body, vnp_SecureHash: vnpaySign(data, merchant.hashSecret) }
}

// Thứ tự ký phản hồi `querydr`; trường tuỳ chọn vắng mặt ký như chuỗi rỗng
const QUERYDR_RESPONSE_FIELDS = [
  'vnp_ResponseId',
  'vnp_Command',
  'vnp_ResponseCode',
  'vnp_Message',
  'vnp_TmnCode',
  'vnp_TxnRef',
  'vnp_Amount',
  'vnp_BankCode',
  'vnp_PayDate',
  'vnp_TransactionNo',
  'vnp_TransactionType',
  'vnp_TransactionStatus',
  'vnp_OrderInfo',
  'vnp_PromotionCode',
  'vnp_PromotionAmount',
] as const

/** Phản hồi do VNPay ký và đúng là của giao dịch đã hỏi, không phải của giao dịch khác. */
export function vnpayQuerydrResponseValid(
  response: Record<string, string>,
  txnRef: string,
  hashSecret: string,
): boolean {
  const data = QUERYDR_RESPONSE_FIELDS.map((name) => response[name] ?? '').join('|')
  const expected = Buffer.from(vnpaySign(data, hashSecret))
  const actual = Buffer.from((response['vnp_SecureHash'] ?? '').toLowerCase())
  const signed = actual.length === expected.length && timingSafeEqual(actual, expected)
  return signed && response['vnp_TxnRef'] === txnRef
}

/**
 * Kết quả cuối mà `querydr` cho biết; null khi VNPay chưa có (khách chưa trả xong, `01`, hay
 * chưa từng mở trang, `91`). Trạng thái khác như "đảo giao dịch" để người xem, không tự ghi.
 */
export function querydrResult(response: Record<string, string>): GatewayResult | null {
  if (response['vnp_ResponseCode'] !== '00') return null
  const status = response['vnp_TransactionStatus']
  if (status !== '00' && status !== '02') return null
  return {
    vnpAmount: response['vnp_Amount'] ?? '',
    outcome: status === '00' ? 'SUCCEEDED' : 'FAILED',
    transactionNo: response['vnp_TransactionNo'] || null,
  }
}
