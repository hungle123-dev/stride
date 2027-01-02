import { formatVnd } from '../../../shared/models/money.ts'
import { DELIVERY_DAYS } from '../../../shared/models/shipping.ts'
import type { OrderDetail, OrderEvent, OrderStatus } from '../../order/index.ts'
import type { EmailView } from './email-view.ts'
import { refundEmail } from './refund-email.ts'
import { returnEmail } from './return-email.ts'

export interface OrderEmailInput {
  event: OrderEvent
  order: OrderDetail
  customerName: string
  /** Trang chi tiết đơn trên web. */
  orderUrl: string
}

/** Sự kiện có email kèm tóm tắt đơn; đổi trả và hoàn tiền có thư riêng. */
type SummaryEvent = Exclude<OrderEvent, { type: 'RETURN_UPDATED' | 'PAYMENT_REFUNDED' }>

type EmailKind = 'PLACED' | 'PAID' | Exclude<OrderStatus, 'PENDING'>

// FR-NTF-02: mỗi sự kiện một tiêu đề, một câu mở đầu và một bước trên thanh tiến trình;
// phần đơn hàng bên dưới giống nhau.
const COPY: Record<
  EmailKind,
  { subject: (code: string) => string; heading: string; lead: string; step?: number }
> = {
  PLACED: {
    subject: (code) => `Stride đã nhận đơn ${code}`,
    heading: 'Đã nhận đơn',
    lead: 'Cảm ơn bạn đã đặt hàng. Stride sẽ xác nhận đơn sớm nhất có thể.',
    step: 1,
  },
  PAID: {
    subject: (code) => `Stride đã nhận thanh toán đơn ${code}`,
    heading: 'Đã nhận thanh toán',
    lead: 'Stride đã nhận đủ tiền cho đơn của bạn qua VNPay.',
    step: 1,
  },
  CONFIRMED: {
    subject: (code) => `Đơn ${code} đã được xác nhận`,
    heading: 'Đơn đã xác nhận',
    lead: 'Stride đang chuẩn bị hàng để giao cho bạn.',
    step: 2,
  },
  SHIPPING: {
    subject: (code) => `Đơn ${code} đang được giao`,
    heading: 'Đang giao đến bạn',
    lead: 'Đơn đã rời kho và đang trên đường tới địa chỉ của bạn.',
    step: 3,
  },
  DELIVERED: {
    subject: (code) => `Đơn ${code} đã giao thành công`,
    heading: 'Giao thành công',
    lead: 'Cảm ơn bạn đã mua sắm tại Stride.',
    step: 4,
  },
  CANCELLED: {
    subject: (code) => `Đơn ${code} đã bị huỷ`,
    heading: 'Đơn đã huỷ',
    lead: 'Đơn của bạn đã bị huỷ.',
  },
}

const STEPS = ['Đã đặt', 'Đã xác nhận', 'Đang giao', 'Đã giao']

/** Email cho một sự kiện của đơn (FR-NTF-02). Đọc trạng thái từ sự kiện, không từ đơn hiện tại. */
export function orderEmail({ event, order, customerName, orderUrl }: OrderEmailInput): EmailView {
  if (event.type === 'RETURN_UPDATED')
    return returnEmail({ ...event.payload, code: order.code, customerName, orderUrl })
  if (event.type === 'PAYMENT_REFUNDED')
    return refundEmail({ ...event.payload, code: order.code, customerName, orderUrl })
  const { subject, heading, lead, step } = COPY[emailKind(event)]
  const { shippingAddress: to } = order
  return {
    subject: subject(order.code),
    heading,
    greeting: `Chào ${customerName},`,
    paragraphs: [lead, ...extraParagraphs(event, order)],
    button: { label: 'Xem đơn', url: orderUrl },
    order: {
      code: order.code,
      ...(step !== undefined && {
        steps: STEPS.map((label, index) => ({ label, done: index < step })),
      }),
      items: order.items.map((item) => ({
        name: item.productName,
        detail: `${item.colorwayName}, size ${item.size}`,
        quantity: item.quantity,
        total: formatVnd(item.lineTotal),
        // Ảnh trong repo là đường dẫn từ gốc web; trình đọc mail cần địa chỉ đầy đủ
        imageUrl: item.imageUrl === null ? null : new URL(item.imageUrl, orderUrl).href,
      })),
      totals: [
        { label: 'Tạm tính', value: formatVnd(order.subtotal) },
        ...discountRows(order),
        { label: 'Cách giao', value: shippingLabel(order) },
        {
          label: 'Phí giao hàng',
          value: order.shippingFee === 0 ? 'Miễn phí' : formatVnd(order.shippingFee),
        },
        { label: 'Tổng cộng', value: formatVnd(order.total), strong: true },
        { label: 'Thanh toán', value: paymentLabel(order) },
      ],
      address: [
        `${to.recipientName}, ${to.phone}`,
        [to.street, to.ward, to.district, to.province].filter(Boolean).join(', '),
      ],
    },
  }
}

function emailKind(event: SummaryEvent): EmailKind {
  if (event.type === 'ORDER_PLACED') return 'PLACED'
  if (event.type === 'PAYMENT_SUCCEEDED') return 'PAID'
  const { to } = event.payload
  // Máy trạng thái (SRS mục 3.1) không có cạnh nào quay về PENDING
  if (to === 'PENDING') throw new Error('Không có email cho đơn chuyển về PENDING')
  return to
}

function trackingLines({ trackingCode, carrier }: OrderDetail): string[] {
  const code = `Mã vận đơn: ${trackingCode}`
  if (carrier === null) return [code]
  return [`${code} (${carrier.name}). Tra hành trình tại ${carrier.trackingUrl}`]
}

/** Câu nói thêm theo sự kiện và tình trạng tiền: nhắc trả, lý do huỷ, hoàn tiền. */
function extraParagraphs(event: SummaryEvent, order: OrderDetail): string[] {
  const paid = order.paymentStatus === 'PAID'
  // Thư gửi trễ (hàng đợi kẹt) thì đơn có thể đã huỷ: giục trả lúc đó là sai
  const payable = order.paymentMethod === 'ONLINE' && order.status === 'PENDING' && !paid
  if (event.type === 'ORDER_PLACED' && payable)
    return [
      'Đơn thanh toán online: hãy trả tiền qua VNPay ở trang đơn hàng. Đơn chưa trả trong thời hạn sẽ tự huỷ.',
    ]
  // BR-17: tiền về sau khi đơn đã huỷ, Stride phải hoàn
  if (event.type === 'PAYMENT_SUCCEEDED' && order.status === 'CANCELLED')
    return ['Đơn này đã bị huỷ trước khi tiền về, nên Stride sẽ hoàn lại toàn bộ số tiền cho bạn.']
  if (event.type !== 'ORDER_STATUS_CHANGED') return []
  const { to, reason } = event.payload
  if (to === 'SHIPPING' && order.trackingCode !== null) return trackingLines(order)
  const refund = 'Bạn đã trả tiền cho đơn này, nên Stride sẽ hoàn lại toàn bộ số tiền cho bạn.'
  return [
    ...(reason !== null ? [`Lý do: ${reason}`] : []),
    ...(to === 'CANCELLED' && paid ? [refund] : []),
  ]
}

function discountRows({ promoCode, discount }: OrderDetail) {
  if (discount === 0) return []
  return [{ label: `Giảm giá (${promoCode ?? ''})`, value: `-${formatVnd(discount)}` }]
}

function shippingLabel({ shippingMethod }: OrderDetail): string {
  const { minDays, maxDays } = DELIVERY_DAYS[shippingMethod]
  const name = shippingMethod === 'EXPRESS' ? 'Giao nhanh' : 'Giao tiêu chuẩn'
  return `${name} (${minDays}–${maxDays} ngày)`
}

function paymentLabel(order: OrderDetail): string {
  if (order.paymentStatus === 'PAID') return 'Đã thanh toán'
  return order.paymentMethod === 'ONLINE' ? 'Online, chưa thanh toán' : 'Khi nhận hàng (COD)'
}
