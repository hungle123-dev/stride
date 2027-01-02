import { describe, expect, it } from 'vitest'
import {
  orderEmail,
  type OrderEmailInput,
} from '../../../src/modules/notification/models/order-email.ts'
import { renderEmail } from '../../../src/modules/notification/templates/render.ts'
import type { OrderDetail } from '../../../src/modules/order/models/order-detail.ts'
import type { OrderStatus } from '../../../src/modules/order/models/order-status.ts'
import type { OrderEvent } from '../../../src/modules/order/models/outbox-event.ts'
import { formatVnd, toMoney } from '../../../src/shared/models/money.ts'

const ORDER: OrderDetail = {
  code: 'DH-20261223-0001',
  status: 'PENDING',
  paymentMethod: 'COD',
  paymentStatus: 'UNPAID',
  paymentDueAt: null,
  refundStatus: null,
  lastPaymentFailed: false,
  paymentUnderReview: false,
  promoCode: null,
  discount: toMoney(0),
  shippingMethod: 'STANDARD',
  subtotal: toMoney(6_580_000),
  shippingFee: toMoney(0),
  total: toMoney(6_580_000),
  shippingAddress: {
    recipientName: 'Nguyễn An',
    phone: '0901234567',
    province: 'Hà Nội',
    district: 'Quận Ba Đình',
    ward: 'Phường Kim Mã',
    street: '12 Kim Mã',
  },
  note: null,
  items: [
    {
      skuId: 'sku-1',
      productSlug: 'vapor',
      productName: 'Giày chạy Vapor',
      colorwayName: 'Đen',
      styleCode: 'VPR-001',
      size: '42',
      imageUrl: null,
      unitPrice: toMoney(3_290_000),
      quantity: 2,
      lineTotal: toMoney(6_580_000),
    },
  ],
  history: [],
  cancelledAt: null,
  cancelReason: null,
  trackingCode: null,
  carrier: null,
  createdAt: new Date('2026-12-23T03:00:00Z'),
}

const PLACED: OrderEvent = { type: 'ORDER_PLACED', orderId: 'order-1', payload: {} }
const PAID: OrderEvent = { type: 'PAYMENT_SUCCEEDED', orderId: 'order-1', payload: {} }

function changed(to: OrderStatus, reason: string | null = null): OrderEvent {
  return {
    type: 'ORDER_STATUS_CHANGED',
    orderId: 'order-1',
    payload: { from: 'PENDING', to, reason },
  }
}

function render(overrides: Partial<OrderEmailInput> = {}) {
  return renderEmail(
    orderEmail({
      event: PLACED,
      order: ORDER,
      customerName: 'An',
      orderUrl: 'http://localhost:5173/tai-khoan/don-hang/DH-20261223-0001',
      ...overrides,
    }),
  )
}

describe('renderOrderEmail', () => {
  it('FR-ORD-13: shows the discount and its code', () => {
    const order = { ...ORDER, promoCode: 'SALE10', discount: toMoney(658_000) }

    const email = render({
      event: { type: 'ORDER_PLACED', orderId: 'order-1', payload: {} },
      order,
      customerName: 'An',
      orderUrl: 'https://stride.example/don',
    })

    expect(email.text).toContain(`Giảm giá (SALE10): -${formatVnd(toMoney(658_000))}`)
  })

  it('FR-NTF-02: asks for payment only while the online order is still waiting for it', () => {
    const order = { ...ORDER, paymentMethod: 'ONLINE' as const, paymentStatus: 'UNPAID' as const }

    expect(render({ event: PLACED, order }).text).toContain('hãy trả tiền qua VNPay')
    const cancelled = { ...order, status: 'CANCELLED' as const }
    expect(render({ event: PLACED, order: cancelled }).text).not.toContain('hãy trả tiền')
  })

  it('FR-ORD-12: names the shipping method and its delivery time', () => {
    const order = { ...ORDER, shippingMethod: 'EXPRESS' as const, shippingFee: toMoney(40_000) }

    const email = render({
      event: { type: 'ORDER_PLACED', orderId: 'order-1', payload: {} },
      order,
      customerName: 'An',
      orderUrl: 'https://stride.example/don',
    })

    expect(email.text).toContain('Cách giao: Giao nhanh (1–2 ngày)')
  })

  it.each([
    ['placed', PLACED, 'Stride đã nhận đơn DH-20261223-0001'],
    ['confirmed', changed('CONFIRMED'), 'Đơn DH-20261223-0001 đã được xác nhận'],
    ['shipping', changed('SHIPPING'), 'Đơn DH-20261223-0001 đang được giao'],
    ['delivered', changed('DELIVERED'), 'Đơn DH-20261223-0001 đã giao thành công'],
    ['cancelled', changed('CANCELLED'), 'Đơn DH-20261223-0001 đã bị huỷ'],
    ['payment', PAID, 'Stride đã nhận thanh toán đơn DH-20261223-0001'],
  ])('FR-NTF-02: the %s email has a Vietnamese subject naming the order', (_, event, subject) => {
    expect(render({ event }).subject).toBe(subject)
  })

  it('FR-NTF-02: the text version lists the lines, totals, address and a link to the order', () => {
    const { text } = render()

    expect(text).toMatch(/^Chào An,/)
    expect(text).toMatch(/- Giày chạy Vapor \(Đen, size 42\) × 2: 6\.580\.000\s₫/)
    expect(text).toContain('Phí giao hàng: Miễn phí')
    expect(text).toMatch(/Tổng cộng: 6\.580\.000\s₫/)
    expect(text).toContain('Thanh toán: Khi nhận hàng (COD)')
    expect(text).toContain('Nguyễn An, 0901234567\n12 Kim Mã, Phường Kim Mã, Quận Ba Đình, Hà Nội')
    expect(text).toContain('Xem đơn: http://localhost:5173/tai-khoan/don-hang/DH-20261223-0001')
  })

  it('FR-NTF-02: a cancellation email gives the reason in both versions', () => {
    const { text, html } = render({ event: changed('CANCELLED', 'Khách đổi ý') })

    expect(text).toContain('Lý do: Khách đổi ý')
    expect(html).toContain('Lý do: Khách đổi ý')
    expect(render({ event: changed('CANCELLED') }).text).not.toContain('Lý do')
  })

  it('FR-NTF-02: shows the shipping fee when there is one and "paid" once the order is paid', () => {
    const order = { ...ORDER, shippingFee: toMoney(30_000), paymentStatus: 'PAID' as const }
    const { text } = render({ event: changed('DELIVERED'), order })

    expect(text).toMatch(/Phí giao hàng: 30\.000\s₫/)
    expect(text).toContain('Thanh toán: Đã thanh toán')
  })

  it('FR-NTF-02: an online order not paid yet says so instead of cash on delivery', () => {
    const { text } = render({ order: { ...ORDER, paymentMethod: 'ONLINE' } })

    expect(text).toContain('Thanh toán: Online, chưa thanh toán')
  })

  it('BR-17: a payment email for a cancelled order promises a refund', () => {
    const order = { ...ORDER, status: 'CANCELLED' as const, paymentStatus: 'PAID' as const }

    expect(render({ event: PAID, order }).text).toContain('sẽ hoàn lại toàn bộ số tiền')
    expect(render({ event: PAID, order: { ...order, status: 'PENDING' } }).text).not.toContain(
      'hoàn lại',
    )
  })

  it('NTF-02: escapes what customers typed, so it cannot inject markup into the HTML', () => {
    const order = {
      ...ORDER,
      shippingAddress: { ...ORDER.shippingAddress, street: '1 "A" & <B>' },
    }
    const { html } = render({
      order,
      customerName: '<img src=x onerror=alert(1)>',
      event: changed('CANCELLED', "<script>alert('x')</script>"),
    })

    expect(html).not.toMatch(/<img|<script|<B>/)
    expect(html).toContain('Chào &lt;img src&#x3D;x onerror&#x3D;alert(1)&gt;,')
    expect(html).toContain('&lt;script&gt;alert(&#x27;x&#x27;)&lt;/script&gt;')
    expect(html).toContain('1 &quot;A&quot; &amp; &lt;B&gt;')
  })

  it('FR-ORD-14: the shipping email carries the tracking code', () => {
    const order = { ...ORDER, trackingCode: 'GHN123456' }

    expect(render({ event: changed('SHIPPING'), order }).text).toContain('Mã vận đơn: GHN123456')
    expect(render({ event: changed('DELIVERED'), order }).text).not.toContain('Mã vận đơn')
  })

  it('FR-ORD-14: the shipping email says which carrier and where to look', () => {
    const carrier = { code: 'GHN' as const, name: 'Giao Hàng Nhanh', trackingUrl: 'https://x.test' }
    const order = { ...ORDER, trackingCode: 'GHN123456', carrier }

    expect(render({ event: changed('SHIPPING'), order }).text).toContain(
      'Mã vận đơn: GHN123456 (Giao Hàng Nhanh). Tra hành trình tại https://x.test',
    )
  })

  it('NTF-05: shows progress and the product photo with a full address', () => {
    const items = ORDER.items.map((item) => ({ ...item, imageUrl: '/catalog/VPR-001.webp' }))
    const { html } = render({ event: changed('SHIPPING'), order: { ...ORDER, items } })

    expect(html).toContain('src="http://localhost:5173/catalog/VPR-001.webp"')
    expect(html).toContain('Đang giao đến bạn')
    expect(render({ event: changed('CANCELLED') }).html).not.toContain('Đang giao</td>')
  })

  it('NTF-02: refuses an event moving an order back to PENDING, which the state machine forbids', () => {
    expect(() => render({ event: changed('PENDING') })).toThrow('PENDING')
  })
})

describe('renderOrderEmail and online payment', () => {
  const online = { ...ORDER, paymentMethod: 'ONLINE' as const }

  it('FR-NTF-02: the confirmation of an unpaid online order asks to pay in time', () => {
    expect(render({ order: online }).text).toContain('trả tiền qua VNPay')
    expect(render({ order: { ...online, paymentStatus: 'PAID' } }).text).not.toContain('tự huỷ')
    expect(render().text).not.toContain('VNPay')
  })

  it('BR-17: cancelling a paid order says the money will be refunded', () => {
    const event = changed('CANCELLED', 'Hết hàng')

    expect(render({ event, order: { ...online, paymentStatus: 'PAID' } }).text).toContain(
      'hoàn lại',
    )
    expect(render({ event, order: online }).text).not.toContain('hoàn lại')
  })
})

describe('return emails', () => {
  const updated = (status: 'APPROVED' | 'REJECTED', note: string | null): OrderEvent => ({
    type: 'RETURN_UPDATED',
    orderId: 'order-1',
    payload: { status, refundAmount: 900_000, note },
  })

  it('FR-RET-02: tells the customer the outcome, with the amount or the reason', () => {
    expect(render({ event: updated('APPROVED', null) }).text).toMatch(/Số tiền hoàn: 900\.000\s₫/)
    const rejected = render({ event: updated('REJECTED', 'Đã qua sử dụng') })
    expect(rejected.subject).toBe('Yêu cầu bị từ chối: đơn DH-20261223-0001')
    expect(rejected.text).toContain('Lý do: Đã qua sử dụng')
    expect(rejected.text).not.toContain('Số tiền hoàn')
  })
})

describe('refund email', () => {
  it('FR-NTF-02: says how much was refunded for which order', () => {
    const event: OrderEvent = {
      type: 'PAYMENT_REFUNDED',
      orderId: 'order-1',
      payload: { amount: 900_000 },
    }

    const email = render({ event })

    expect(email.subject).toBe('Đã hoàn tiền: đơn DH-20261223-0001')
    expect(email.text).toMatch(/hoàn 900\.000\s₫/)
  })
})
