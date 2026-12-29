import type { ReactNode } from 'react'
import { BackLink } from '@/components/navigation/back-link.tsx'
import { OrderTotals } from '@/features/cart/index.ts'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { PAYMENT_METHOD_LABELS, SHIPPING_LABELS } from '@/features/orders/utils/payment-labels.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { OrderItems } from './order-items.tsx'
import { OrderProgress } from './order-progress.tsx'
import { OrderStatusBadge } from './order-status-badge.tsx'
import { ShippingAddress } from './shipping-address.tsx'
import { StatusHistory } from './status-history.tsx'

const SECTION_TITLE = 'mb-4 text-xl font-semibold'

interface OrderDetailViewProps {
  order: OrderDetail
  /** Nội dung thẻ `<title>`. */
  title: string
  back: { to: string; label: string }
  /** Ghi thêm sau phương thức thanh toán: đã trả chưa, còn bao lâu để trả. */
  paymentNote?: string | undefined
  /** Đặt ngay dưới tiêu đề: phần thanh toán online. */
  children?: ReactNode
  /** Lối đi thêm dưới mỗi dòng sản phẩm. */
  itemAction?: ((item: OrderDetail['items'][number]) => ReactNode) | undefined
  /** Đặt sau danh sách sản phẩm: đổi trả. */
  afterItems?: ReactNode
  /** Góc phải tiêu đề: nút huỷ của khách. */
  action?: ReactNode
}

/** Chi tiết một đơn của khách (WEB-11); trang quản trị có bố cục riêng (WEB-16). */
export function OrderDetailView({
  order,
  title,
  back,
  paymentNote,
  children,
  afterItems,
  itemAction,
  action,
}: OrderDetailViewProps) {
  return (
    <section className="min-w-0 space-y-9 wrap-anywhere">
      <title>{title}</title>
      <OrderHeading order={order} back={back} paymentNote={paymentNote} action={action} />
      {children}
      {order.status !== 'CANCELLED' && <OrderProgress status={order.status} />}
      <div>
        <h2 className={SECTION_TITLE}>Sản phẩm</h2>
        <OrderItems items={order.items} {...(itemAction && { action: itemAction })} />
      </div>
      {afterItems}
      <div className="grid gap-9 md:grid-cols-2">
        <div className="space-y-4">
          <ShippingAddress address={order.shippingAddress} />
          {order.note && <p className="text-sm text-neutral-500">Ghi chú: {order.note}</p>}
        </div>
        <div>
          <h2 className={SECTION_TITLE}>Thanh toán</h2>
          <OrderTotals
            subtotal={order.subtotal}
            discount={order.discount}
            shippingFee={order.shippingFee}
            total={order.total}
            promoCode={order.promoCode}
          />
        </div>
      </div>
      <div>
        <h2 className={SECTION_TITLE}>Lịch sử trạng thái</h2>
        <StatusHistory history={order.history} />
      </div>
    </section>
  )
}

function OrderHeading({
  order,
  back,
  paymentNote,
  action,
}: Pick<OrderDetailViewProps, 'order' | 'back' | 'paymentNote' | 'action'>) {
  return (
    <div className="space-y-4">
      <BackLink {...back} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-semibold">Đơn {order.code}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-neutral-500">
            Đặt lúc {formatDateTime(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}{' '}
            · {SHIPPING_LABELS[order.shippingMethod]}
            {paymentNote !== undefined && ` · ${paymentNote}`}
          </p>
          {order.trackingCode && (
            <p className="mt-1 text-sm">
              Mã vận đơn: <span className="font-medium">{order.trackingCode}</span>
              {order.carrier && (
                <>
                  {' · '}
                  <a
                    href={order.carrier.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    Tra trên {order.carrier.name}
                  </a>
                </>
              )}
            </p>
          )}
        </div>
        {action}
      </div>
    </div>
  )
}
