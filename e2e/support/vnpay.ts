import { createHmac } from 'node:crypto'
import { expect, type APIRequestContext, type Route } from '@playwright/test'
import { API_URL, VNPAY, WEB_URL } from './config.ts'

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

/** Khách trả xong, hay bấm huỷ ở trang VNPay (mã 24). */
type Outcome = 'paid' | 'cancelled'

/** Chuỗi truy vấn VNPay gửi tới IPN và gắn vào URL quay về. */
function callbackQuery(payment: Record<string, string>, at: Date, outcome: Outcome): string {
  const params: Record<string, string> = {
    vnp_Amount: payment['vnp_Amount'] ?? '',
    vnp_BankCode: 'NCB',
    vnp_CardType: 'ATM',
    vnp_OrderInfo: payment['vnp_OrderInfo'] ?? '',
    vnp_PayDate: vnpayDate(at),
    vnp_ResponseCode: outcome === 'paid' ? '00' : '24',
    vnp_TmnCode: VNPAY.tmnCode,
    vnp_TransactionNo: '14000001',
    vnp_TransactionStatus: outcome === 'paid' ? '00' : '02',
    vnp_TxnRef: payment['vnp_TxnRef'] ?? '',
  }
  const query = signedQuery(params)
  return `${query}&vnp_SecureHash=${sign(query)}`
}

/** Đóng vai trang VNPay: kiểm URL, gửi IPN, chuyển khách về `vnp_ReturnUrl`. Trả mã đơn. */
export async function answerAsVnpay(
  route: Route,
  request: APIRequestContext,
  outcome: Outcome = 'paid',
): Promise<string> {
  const payment = verifiedPaymentParams(route.request().url())
  expect(payment).toMatchObject({ vnp_Command: 'pay', vnp_TmnCode: VNPAY.tmnCode })
  const returnUrl = payment['vnp_ReturnUrl'] ?? ''
  expect(returnUrl.startsWith(`${WEB_URL}/tai-khoan/don-hang/`)).toBe(true)

  const callback = callbackQuery(payment, new Date(), outcome)
  const ipn = await request.get(`${API_URL}/payments/vnpay/ipn?${callback}`)
  expect(await ipn.json()).toEqual({ RspCode: '00', Message: 'Confirm Success' })

  await route.fulfill({ status: 302, headers: { Location: `${returnUrl}?${callback}` } })
  return decodeURIComponent(returnUrl.split('/').at(-1) ?? '')
}

/** Địa chỉ của trang thanh toán giả, để `page.route` chặn lại. */
export const isVnpayPage = (url: URL) => url.hostname === new URL(VNPAY.paymentUrl).hostname

// yyyyMMddHHmmss theo giờ Việt Nam (UTC+7, không có giờ mùa hè)
function vnpayDate(at: Date): string {
  return new Date(at.getTime() + 7 * 60 * 60 * 1000).toISOString().replace(/\D/g, '').slice(0, 14)
}
