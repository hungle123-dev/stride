import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { OrderTotals } from '@/features/cart/index.ts'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { PAYMENT_METHOD_LABELS } from '@/features/orders/utils/payment-labels.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { OrderItems } from './order-items.tsx'
import { OrderProgress } from './order-progress.tsx'
import { OrderStatusBadge } from './order-status-badge.tsx'
import { ShippingAddress } from './shipping-address.tsx'
import { StatusHistory } from './status-history.tsx'

const SECTION_TITLE = 'mb-4 text-xl font-medium'

interface OrderDetailViewProps {
  order: OrderDetail
  /** Nội dung thẻ `<title>`. */
  title: string
  back: { to: string; label: string }
  /** Ghi thêm sau phương thức thanh toán: trạng thái trả tiền của khách, thu tiền của nhân viên. */
  paymentNote?: string | undefined
  /** Phần riêng của từng phía, đặt ngay dưới tiêu đề: thao tác và khách hàng ở trang quản trị. */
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
    <section className="space-y-9">
      <title>{title}</title>
      <div className="space-y-4">
        <Link
          to={back.to}
          className="inline-flex items-center gap-2 text-sm font-medium hover:text-neutral-500"
        >
          <Icon name="chevron-left" className="size-4" />
          {back.label}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-medium">Đơn {order.code}</h1>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="text-sm text-neutral-500">
          Đặt lúc {formatDateTime(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          {paymentNote !== undefined && ` · ${paymentNote}`}
        </p>
      </div>
      {children}
      {order.status !== 'CANCELLED' && (
        <OrderProgress status={order.status} history={order.history} />
      )}
      <div>
        <h2 className={SECTION_TITLE}>Sản phẩm</h2>
        <OrderItems items={order.items} />
      </div>
      <div className="grid gap-9 md:grid-cols-2">
        <div className="space-y-4">
          <ShippingAddress address={order.shippingAddress} />
          {order.note && <p className="text-sm text-neutral-500">Ghi chú: {order.note}</p>}
        </div>
        <div>
          <h2 className={SECTION_TITLE}>Thanh toán</h2>
          <OrderTotals
            subtotal={order.subtotal}
            shippingFee={order.shippingFee}
            total={order.total}
          />
        </div>
      </div>
      <div>
        <h2 className={SECTION_TITLE}>Lịch sử trạng thái</h2>
        <StatusHistory history={order.history} />
      </div>
      {footer}
    </section>
  )
}
