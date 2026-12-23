import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatDateTime } from '../../shared/format-date.ts'
import { OrderTotals } from '../cart/index.ts'
import { OrderItems } from './order-items.tsx'
import { OrderStatusBadge } from './order-status-badge.tsx'
import type { OrderDetail } from './orders-api.ts'
import { ShippingAddress } from './shipping-address.tsx'
import { StatusHistory } from './status-history.tsx'

interface OrderDetailViewProps {
  order: OrderDetail
  /** Nội dung thẻ `<title>`. */
  title: string
  back: { to: string; label: string }
  /** Ghi thêm sau "Thanh toán khi nhận hàng", ví dụ trạng thái thu tiền cho nhân viên. */
  paymentNote?: string
  /** Phần riêng của từng phía, đặt trước địa chỉ giao: thao tác và khách hàng ở trang quản trị. */
  children?: ReactNode
  /** Đặt cuối trang: nút huỷ của khách. */
  footer?: ReactNode
}

/** Chi tiết một đơn, dùng chung cho "Đơn của tôi" (WEB-11) và trang quản trị (WEB-16). */
export function OrderDetailView({
  order,
  title,
  back,
  paymentNote,
  children,
  footer,
}: OrderDetailViewProps) {
  return (
    <section className="max-w-3xl space-y-6">
      <title>{title}</title>
      <Link to={back.to} className="text-sm underline">
        ← {back.label}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Đơn {order.code}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="text-sm text-neutral-600">
        Đặt lúc {formatDateTime(order.createdAt)} · Thanh toán khi nhận hàng
        {paymentNote !== undefined && ` · ${paymentNote}`}
      </p>
      {children}
      <ShippingAddress address={order.shippingAddress} />
      {order.note && <p className="text-sm">Ghi chú: {order.note}</p>}
      <OrderItems items={order.items} />
      <OrderTotals subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.total} />
      <div className="space-y-2">
        <h2 className="font-semibold">Trạng thái</h2>
        <StatusHistory history={order.history} />
      </div>
      {footer}
    </section>
  )
}
