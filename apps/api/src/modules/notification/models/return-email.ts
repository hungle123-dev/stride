import { formatVnd, toMoney } from '../../../shared/models/money.ts'
import type { OrderEvent } from '../../order/index.ts'
import type { EmailView } from './email-view.ts'

type ReturnPayload = Extract<OrderEvent, { type: 'RETURN_UPDATED' }>['payload']

const COPY: Record<ReturnPayload['status'], { heading: string; lead: string }> = {
  REQUESTED: {
    heading: 'Đã nhận yêu cầu trả hàng',
    lead: 'Stride sẽ xem yêu cầu và trả lời bạn qua email.',
  },
  APPROVED: {
    heading: 'Yêu cầu được chấp nhận',
    lead: 'Hãy giữ hàng nguyên tem. Stride sẽ liên hệ để nhận lại hàng.',
  },
  REJECTED: {
    heading: 'Yêu cầu bị từ chối',
    lead: 'Stride chưa thể nhận trả hàng cho yêu cầu này.',
  },
  RECEIVED: { heading: 'Đã nhận hàng trả', lead: 'Stride đang xử lý hoàn tiền cho bạn.' },
  REFUNDED: { heading: 'Đã hoàn tiền', lead: 'Stride đã hoàn tiền cho yêu cầu trả hàng của bạn.' },
}

export function returnEmail({
  status,
  refundAmount,
  note,
  code,
  customerName,
  orderUrl,
}: ReturnPayload & { code: string; customerName: string; orderUrl: string }): EmailView {
  const { heading, lead } = COPY[status]
  return {
    subject: `${heading}: đơn ${code}`,
    heading,
    greeting: `Chào ${customerName},`,
    paragraphs: [
      lead,
      ...(note === null ? [] : [`Lý do: ${note}`]),
      ...(status === 'REJECTED' ? [] : [`Số tiền hoàn: ${formatVnd(toMoney(refundAmount))}`]),
    ],
    button: { label: 'Xem đơn', url: orderUrl },
  }
}
