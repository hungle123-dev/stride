import { carrierOf, type Carrier, type CarrierCode } from '../../../shared/models/carrier.ts'
import { toMoney, type Money } from '../../../shared/models/money.ts'
import type { ShippingMethod } from '../../../shared/models/shipping.ts'
import type { OrderStatus } from './order-status.ts'
import { paymentDueAt, type PaymentMethod, type PaymentStatus } from './payment.ts'
import { refundableIds, type Charge } from './refund.ts'

/** Địa chỉ giao chụp vào đơn lúc đặt (BR-11). */
interface ShippingAddress {
  recipientName: string
  phone: string
  province: string
  district: string
  ward: string
  street: string
}

export interface OrderDetail {
  refundStatus: 'PENDING' | 'RECORDED' | null
  /** Lần trả online mới nhất bị cổng báo không thành, để web không chờ tiếp */
  lastPaymentFailed: boolean
  /** VNPay nghi một lần trả của đơn: đơn được giữ lại chờ kiểm, không còn hạn trả */
  paymentUnderReview: boolean
  code: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  /** Đơn online còn chờ trả: hạn trả (BR-14); đơn khác null */
  paymentDueAt: Date | null
  shippingMethod: ShippingMethod
  subtotal: Money
  /** Mã đã dùng (BR-24); null khi không dùng */
  promoCode: string | null
  discount: Money
  shippingFee: Money
  total: Money
  shippingAddress: ShippingAddress
  note: string | null
  items: OrderDetailItem[]
  history: {
    fromStatus: OrderStatus | null
    toStatus: OrderStatus
    reason: string | null
    createdAt: Date
  }[]
  cancelledAt: Date | null
  cancelReason: string | null
  trackingCode: string | null
  carrier: Carrier | null
  createdAt: Date
}

interface OrderDetailItem {
  skuId: string
  /** Slug hiện tại của sản phẩm, để web mở trang viết đánh giá */
  productSlug: string
  productName: string
  colorwayName: string
  styleCode: string
  size: string
  imageUrl: string | null
  unitPrice: Money
  quantity: number
  lineTotal: Money
}

/** Đơn như đọc từ database: các trường `ship*` là bản chụp địa chỉ, tiền là số nguyên VND. */
export interface OrderDetailSource {
  /** Trang của khách đọc mọi giao dịch (kèm `status`), theo thứ tự tạo; quản trị chỉ đọc giao dịch đã thu */
  payments: (Charge & { status?: string; suspectAt?: Date | null })[]
  code: string
  status: OrderStatus
  paymentMethod: OrderDetail['paymentMethod']
  paymentStatus: OrderDetail['paymentStatus']
  shippingMethod: ShippingMethod
  subtotal: number
  promoCode: string | null
  discount: number
  shippingFee: number
  total: number
  note: string | null
  shipRecipientName: string
  shipPhone: string
  shipProvince: string
  shipDistrict: string
  shipWard: string
  shipStreet: string
  items: (Omit<OrderDetailItem, 'productSlug' | 'unitPrice' | 'lineTotal'> & {
    unitPrice: number
    lineTotal: number
    sku: { colorway: { product: { slug: string } } }
  })[]
  history: OrderDetail['history']
  cancelledAt: Date | null
  cancelReason: string | null
  trackingCode: string | null
  carrier: CarrierCode | null
  createdAt: Date
}

/** Phản hồi chi tiết đơn, dùng chung cho trang của khách và của nhân viên. */
export function toOrderDetail(row: OrderDetailSource, paymentTtlMs: number): OrderDetail {
  const charges = row.payments.filter((p) => (p.status ?? 'SUCCEEDED') === 'SUCCEEDED')
  // Cùng nghĩa với UNRESOLVED_SUSPECT: bị nghi mà chưa có kết quả cuối
  const underReview = row.payments.some(
    (p) => p.suspectAt && (p.status === 'PENDING' || p.status === 'EXPIRED'),
  )
  return {
    paymentUnderReview: underReview,
    lastPaymentFailed: row.payments.at(-1)?.status === 'FAILED',
    refundStatus:
      refundableIds(row.status, charges).size > 0
        ? 'PENDING'
        : charges.some((p) => p.refundedAt !== null)
          ? 'RECORDED'
          : null,
    code: row.code,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    paymentDueAt: underReview ? null : paymentDueAt(row, paymentTtlMs),
    shippingMethod: row.shippingMethod,
    subtotal: toMoney(row.subtotal),
    promoCode: row.promoCode,
    discount: toMoney(row.discount),
    shippingFee: toMoney(row.shippingFee),
    total: toMoney(row.total),
    shippingAddress: {
      recipientName: row.shipRecipientName,
      phone: row.shipPhone,
      province: row.shipProvince,
      district: row.shipDistrict,
      ward: row.shipWard,
      street: row.shipStreet,
    },
    note: row.note,
    items: row.items.map(({ sku, ...item }) => ({
      ...item,
      productSlug: sku.colorway.product.slug,
      unitPrice: toMoney(item.unitPrice),
      lineTotal: toMoney(item.lineTotal),
    })),
    history: row.history,
    cancelledAt: row.cancelledAt,
    cancelReason: row.cancelReason,
    trackingCode: row.trackingCode,
    carrier: carrierOf(row.carrier),
    createdAt: row.createdAt,
  }
}
