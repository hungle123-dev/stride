import { formatVnd } from '../../../shared/models/money.ts'
import { DELIVERY_DAYS } from '../../../shared/models/shipping.ts'
import type { OrderDetail, OrderEvent, OrderStatus } from '../../order/index.ts'

/** Email gửi khách. Luôn có bản text, cho trình đọc mail không hiện HTML. */
export interface OrderEmail {
  subject: string
  text: string
  html: string
}

export interface OrderEmailInput {
  event: OrderEvent
  order: OrderDetail
  customerName: string
  /** Trang chi tiết đơn trên web. */
  orderUrl: string
}

type EmailKind = 'PLACED' | 'PAID' | Exclude<OrderStatus, 'PENDING'>

// FR-NTF-02: mỗi sự kiện một tiêu đề và một câu mở đầu; phần đơn hàng bên dưới giống nhau.
const COPY: Record<EmailKind, { subject: (code: string) => string; lead: string }> = {
  PLACED: {
    subject: (code) => `Stride đã nhận đơn ${code}`,
    lead: 'Cảm ơn bạn đã đặt hàng. Stride sẽ xác nhận đơn sớm nhất có thể.',
  },
  PAID: {
    subject: (code) => `Stride đã nhận thanh toán đơn ${code}`,
    lead: 'Stride đã nhận đủ tiền cho đơn của bạn qua VNPay.',
  },
  CONFIRMED: {
    subject: (code) => `Đơn ${code} đã được xác nhận`,
    lead: 'Stride đang chuẩn bị hàng để giao cho bạn.',
  },
  SHIPPING: {
    subject: (code) => `Đơn ${code} đang được giao`,
    lead: 'Đơn đã rời kho và đang trên đường tới địa chỉ của bạn.',
  },
  DELIVERED: {
    subject: (code) => `Đơn ${code} đã giao thành công`,
    lead: 'Cảm ơn bạn đã mua sắm tại Stride.',
  },
  CANCELLED: { subject: (code) => `Đơn ${code} đã bị huỷ`, lead: 'Đơn của bạn đã bị huỷ.' },
}

/** Nội dung chung của hai bản text và HTML, để hai bản không bao giờ nói khác nhau. */
interface Content {
  greeting: string
  paragraphs: string[]
  code: string
  items: string[]
  totals: [label: string, value: string][]
  address: string[]
  orderUrl: string
}

/** Email cho một sự kiện của đơn (FR-NTF-02). Đọc trạng thái từ sự kiện, không từ đơn hiện tại. */
export function renderOrderEmail(input: OrderEmailInput): OrderEmail {
  const copy = COPY[emailKind(input.event)]
  const content = toContent(input, copy.lead)
  return {
    subject: copy.subject(input.order.code),
    text: renderText(content),
    html: renderHtml(content),
  }
}

function emailKind(event: OrderEvent): EmailKind {
  if (event.type === 'ORDER_PLACED') return 'PLACED'
  if (event.type === 'PAYMENT_SUCCEEDED') return 'PAID'
  const { to } = event.payload
  // Máy trạng thái (SRS mục 3.1) không có cạnh nào quay về PENDING
  if (to === 'PENDING') throw new Error('Không có email cho đơn chuyển về PENDING')
  return to
}

function toContent(
  { event, order, customerName, orderUrl }: OrderEmailInput,
  lead: string,
): Content {
  const { shippingAddress: to } = order
  return {
    greeting: `Chào ${customerName},`,
    paragraphs: [lead, ...extraParagraphs(event, order)],
    code: order.code,
    items: order.items.map(
      (item) =>
        `${item.productName} (${item.colorwayName}, size ${item.size}) × ${item.quantity}: ${formatVnd(item.lineTotal)}`,
    ),
    totals: [
      ['Tạm tính', formatVnd(order.subtotal)],
      ...discountRows(order),
      ['Cách giao', shippingLabel(order)],
      ['Phí giao hàng', order.shippingFee === 0 ? 'Miễn phí' : formatVnd(order.shippingFee)],
      ['Tổng cộng', formatVnd(order.total)],
      ['Thanh toán', paymentLabel(order)],
    ],
    address: [
      `${to.recipientName}, ${to.phone}`,
      [to.street, to.ward, to.district, to.province].join(', '),
    ],
    orderUrl,
  }
}

/** Câu nói thêm theo sự kiện và tình trạng tiền: nhắc trả, lý do huỷ, hoàn tiền. */
function extraParagraphs(event: OrderEvent, order: OrderDetail): string[] {
  const paid = order.paymentStatus === 'PAID'
  if (event.type === 'ORDER_PLACED' && order.paymentMethod === 'ONLINE' && !paid)
    return [
      'Đơn thanh toán online: hãy trả tiền qua VNPay ở trang đơn hàng. Đơn chưa trả trong thời hạn sẽ tự huỷ.',
    ]
  // BR-17: tiền về sau khi đơn đã huỷ, Stride phải hoàn
  if (event.type === 'PAYMENT_SUCCEEDED' && order.status === 'CANCELLED')
    return ['Đơn này đã bị huỷ trước khi tiền về, nên Stride sẽ hoàn lại toàn bộ số tiền cho bạn.']
  if (event.type !== 'ORDER_STATUS_CHANGED') return []
  const { to, reason } = event.payload
  const refund = 'Bạn đã trả tiền cho đơn này, nên Stride sẽ hoàn lại toàn bộ số tiền cho bạn.'
  return [
    ...(reason !== null ? [`Lý do: ${reason}`] : []),
    ...(to === 'CANCELLED' && paid ? [refund] : []),
  ]
}

function discountRows({ promoCode, discount }: OrderDetail): Content['totals'] {
  if (discount === 0) return []
  return [[`Giảm giá (${promoCode ?? ''})`, `-${formatVnd(discount)}`]]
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

function renderText(content: Content): string {
  return [
    content.greeting,
    '',
    ...content.paragraphs,
    '',
    `Đơn ${content.code}`,
    ...content.items.map((item) => `- ${item}`),
    '',
    ...content.totals.map(([label, value]) => `${label}: ${value}`),
    '',
    `Giao tới: ${content.address.join('\n')}`,
    '',
    `Xem đơn: ${content.orderUrl}`,
    '',
    'Stride',
  ].join('\n')
}

// Tên, địa chỉ, lý do huỷ do người dùng nhập: phải escape, nếu không một dòng "<img onerror>"
// trong tên sẽ chạy trong trình đọc mail của khách.
function renderHtml(content: Content): string {
  const e = escapeHtml
  const rows = content.totals
    .map(([label, value]) => `<tr><td>${e(label)}</td><td align="right">${e(value)}</td></tr>`)
    .join('')
  return [
    '<!DOCTYPE html><html lang="vi"><body style="font-family:sans-serif;line-height:1.5">',
    `<p>${e(content.greeting)}</p>`,
    ...content.paragraphs.map((paragraph) => `<p>${e(paragraph)}</p>`),
    `<h2 style="font-size:16px">Đơn ${e(content.code)}</h2>`,
    `<ul>${content.items.map((item) => `<li>${e(item)}</li>`).join('')}</ul>`,
    `<table cellpadding="4">${rows}</table>`,
    `<p>Giao tới:<br>${content.address.map(e).join('<br>')}</p>`,
    `<p><a href="${e(content.orderUrl)}">Xem đơn</a></p>`,
    '<p>Stride</p></body></html>',
  ].join('\n')
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)
}
