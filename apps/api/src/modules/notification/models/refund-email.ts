import { formatVnd, toMoney } from '../../../shared/models/money.ts'
import type { EmailView } from './email-view.ts'

/** FR-NTF-02: báo đã hoàn một khoản tiền của đơn (BR-27). */
export function refundEmail({
  amount,
  code,
  customerName,
  orderUrl,
}: {
  amount: number
  code: string
  customerName: string
  orderUrl: string
}): EmailView {
  return {
    subject: `Đã hoàn tiền: đơn ${code}`,
    heading: 'Đã hoàn tiền',
    greeting: `Chào ${customerName},`,
    paragraphs: [
      `Stride đã hoàn ${formatVnd(toMoney(amount))} cho đơn ${code}.`,
      'Thời gian tiền về tài khoản tuỳ ngân hàng của bạn.',
    ],
    button: { label: 'Xem đơn', url: orderUrl },
  }
}
