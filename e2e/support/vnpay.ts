import { createHmac } from 'node:crypto'
import { VNPAY } from './config.ts'

// Ký như VNPay 2.1.0 (ADR-0013), viết lại độc lập với API: hai bên cùng sai một kiểu thì test
// dùng code của API sẽ vẫn xanh. Tham số xếp theo tên, mã hoá như form (dấu cách thành +).

function signedQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .toSorted()
    .map((key) => `${key}=${encodeURIComponent(params[key] ?? '').replaceAll('%20', '+')}`)
    .join('&')
}

function sign(query: string): string {
  return createHmac('sha512', VNPAY.hashSecret).update(query, 'utf8').digest('hex')
}

/** Tham số `vnp_*` của URL trang thanh toán; ném lỗi khi chữ ký không khớp khoá E2E. */
export function verifiedPaymentParams(paymentUrl: string): Record<string, string> {
  const { vnp_SecureHash: hash, ...params } = Object.fromEntries(new URL(paymentUrl).searchParams)
  if (hash !== sign(signedQuery(params))) throw new Error(`Chữ ký sai: ${paymentUrl}`)
  return params
}

/** Chuỗi truy vấn VNPay gửi tới IPN và gắn vào URL quay về khi khách trả tiền xong. */
export function paidCallbackQuery(payment: Record<string, string>, paidAt: Date): string {
  const params: Record<string, string> = {
    vnp_Amount: payment['vnp_Amount'] ?? '',
    vnp_BankCode: 'NCB',
    vnp_CardType: 'ATM',
    vnp_OrderInfo: payment['vnp_OrderInfo'] ?? '',
    vnp_PayDate: vnpayDate(paidAt),
    vnp_ResponseCode: '00',
    vnp_TmnCode: VNPAY.tmnCode,
    vnp_TransactionNo: '14000001',
    vnp_TransactionStatus: '00',
    vnp_TxnRef: payment['vnp_TxnRef'] ?? '',
  }
  const query = signedQuery(params)
  return `${query}&vnp_SecureHash=${sign(query)}`
}

// yyyyMMddHHmmss theo giờ Việt Nam (UTC+7, không có giờ mùa hè)
function vnpayDate(at: Date): string {
  return new Date(at.getTime() + 7 * 60 * 60 * 1000).toISOString().replace(/\D/g, '').slice(0, 14)
}
