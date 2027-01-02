// Giao thức VNPay 2.1.0 (ADR-0013): dựng URL, ký, đọc IPN và `querydr`. Luật thanh toán của Stride
// (BR-14, BR-17, BR-18) nằm ở payment.ts, không phụ thuộc cổng nào.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Money } from '../../../shared/models/money.ts'
import { VIETNAM_OFFSET_MS } from '../../../shared/models/vietnam-day.ts'
import type { CheckoutRequest, GatewayOutcome, GatewayResult, LookupAnswer } from './gateway.ts'

export interface VnpayMerchant {
  paymentUrl: string
  tmnCode: string
  hashSecret: string
}

/** VNPay tính tiền theo đơn vị nhỏ nhất: 10.000 ₫ là `1000000`. */
function vnpayAmount(amount: Money): string {
  return String(amount * 100)
}

/** `vnp_TxnRef`: id giao dịch viết liền, vì VNPay chỉ nhận chữ và số. */
export function vnpayTxnRef(paymentId: string): string {
  return paymentId.replaceAll('-', '')
}

/** URL trang thanh toán VNPay 2.1.0, ký HMAC-SHA512: khách sửa số tiền trên URL thì VNPay từ chối. */
export function vnpayPaymentUrl(request: CheckoutRequest, merchant: VnpayMerchant): string {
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

/** Chữ ký của IPN (hay URL quay về): ký lại mọi tham số `vnp_*` trừ chính chữ ký rồi so. */
export function vnpaySignatureValid(params: Record<string, string>, hashSecret: string): boolean {
  const { vnp_SecureHash: received = '', vnp_SecureHashType: _type, ...signed } = params
  return signatureMatches(vnpayQuery(signed), received, hashSecret)
}

/** Id giao dịch từ `vnp_TxnRef`; không đúng dạng thì không có giao dịch nào như vậy. */
export function paymentIdFromTxnRef(txnRef: string): string | null {
  const match = /^([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/.exec(txnRef)
  return match === null ? null : match.slice(1).join('-')
}

/**
 * Khách đã bị trừ tiền mà giao dịch chưa thành công: 04 là giao dịch đảo, 07 là nghi gian lận. Ghi
 * thất bại thì tiền không còn ai theo dõi.
 */
const SUSPECT_STATUSES = new Set(['04', '07'])
/** 05, 06, 09: đang hoàn, đã gửi ngân hàng hoàn, bị từ chối hoàn. */
const REFUND_STATUSES = new Set(['05', '06', '09'])
/** `vnp_TransactionType` 02, 03: hoàn toàn phần, hoàn một phần. */
const REFUND_TYPES = new Set(['02', '03'])

/** ADR-0013: chỉ thành công khi cả mã phản hồi lẫn trạng thái giao dịch là `00`. */
export function vnpayOutcome(params: Record<string, string>): GatewayOutcome {
  const status = params['vnp_TransactionStatus'] ?? ''
  if (params['vnp_ResponseCode'] === '07' || SUSPECT_STATUSES.has(status)) return 'SUSPECT'
  const paid = params['vnp_ResponseCode'] === '00' && params['vnp_TransactionStatus'] === '00'
  return paid ? 'SUCCEEDED' : 'FAILED'
}

/**
 * Kết quả trong một IPN đã kiểm chữ ký; null khi thiếu trường VNPay ghi là bắt buộc. Link thanh
 * toán của Stride ký cùng khoá, nên chỉ chữ ký đúng chưa đủ chứng minh đây là IPN.
 */
export function vnpayIpnResult(params: Record<string, string>): GatewayResult | null {
  if (!params['vnp_ResponseCode'] || !params['vnp_TransactionStatus']) return null
  return {
    amount: vndAmount(params['vnp_Amount']),
    outcome: vnpayOutcome(params),
    transactionNo: params['vnp_TransactionNo'] ?? null,
  }
}

/** Ngược của `vnpayAmount`; thiếu hay sai dạng thì ra số không khớp giao dịch nào. */
function vndAmount(value: string | undefined): number {
  return Number(value ?? '') / 100
}

export type VnpayIpnCode = '00' | '01' | '02' | '04' | '97' | '99'

// Câu trả lời VNPay mong đợi cho từng mã; VNPay đọc `RspCode`, `Message` chỉ để người xem
const IPN_MESSAGES: Record<VnpayIpnCode, string> = {
  '00': 'Confirm Success',
  '01': 'Order not found',
  '02': 'Order already confirmed',
  '04': 'Invalid amount',
  '97': 'Invalid signature',
  '99': 'Unknown error',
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
  const signed = signatureMatches(data, response['vnp_SecureHash'] ?? '', hashSecret)
  return signed && response['vnp_TxnRef'] === txnRef
}

/** Mã VNPay trả khi không tra được (bảng mã lỗi của `querydr`): 02 sai mã website, 03 sai dữ liệu, 97 sai chữ ký. */
const MISCONFIGURED_CODES = new Set(['02', '03', '97'])

/**
 * Đọc phản hồi `querydr`. Chỉ mã `00` cần chữ ký, vì chỉ nó dẫn tới việc ghi tiền: VNPay trả các
 * mã lỗi mà không ký.
 */
export function querydrAnswer(
  response: Record<string, string>,
  { txnRef, hashSecret }: { txnRef: string; hashSecret: string },
): LookupAnswer {
  const code = response['vnp_ResponseCode'] ?? ''
  if (code === '91') return { kind: 'unpaid' }
  if (code === '94') return { kind: 'too_soon' }
  if (MISCONFIGURED_CODES.has(code)) return { kind: 'misconfigured', code }
  if (code !== '00' || !vnpayQuerydrResponseValid(response, txnRef, hashSecret))
    return { kind: 'rejected' }
  return transactionAnswer(response)
}

function transactionAnswer(response: Record<string, string>): LookupAnswer {
  const status = response['vnp_TransactionStatus'] ?? ''
  const type = response['vnp_TransactionType'] ?? ''
  if (REFUND_STATUSES.has(status) || REFUND_TYPES.has(type)) return { kind: 'refunded' }
  if (status === '01') return { kind: 'unpaid' }
  const known = status === '00' || status === '02' || SUSPECT_STATUSES.has(status)
  if (!known) return { kind: 'rejected' }
  const result = {
    amount: vndAmount(response['vnp_Amount']),
    outcome: vnpayOutcome(response),
    transactionNo: response['vnp_TransactionNo'] || null,
  }
  return { kind: 'result', result }
}

function signatureMatches(data: string, received: string, hashSecret: string): boolean {
  const expected = Buffer.from(vnpaySign(data, hashSecret))
  const actual = Buffer.from(received.toLowerCase())
  // So thời gian hằng để không lộ chữ ký đúng qua thời gian phản hồi
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
