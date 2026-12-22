import { Link, Navigate, useLocation, useParams } from 'react-router'
import { ApiError } from '../api/client.ts'
import type { OrderDetail } from '../api/orders.ts'
import { OrderSummary } from '../components/cart/order-summary.tsx'
import { CancelOrder } from '../components/order/cancel-order.tsx'
import { OrderItems, ShippingAddress } from '../components/order/order-items.tsx'
import { OrderStatusBadge, StatusHistory } from '../components/order/order-status.tsx'
import { ErrorMessage } from '../components/ui/error-message.tsx'
import { useOrder } from '../hooks/use-orders.ts'
import { useSession } from '../hooks/use-session.ts'
import { formatDateTime } from '../lib/format-date.ts'
import { NotFoundPage } from './not-found-page.tsx'

/** Chi tiết một đơn (WEB-11): `/tai-khoan/don-hang/{code}`. */
export function OrderDetailPage() {
  const { user, isPending } = useSession()
  const location = useLocation()

  if (isPending) return <p>Đang tải…</p>
  if (user === null) {
    return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(location.pathname)}`} replace />
  }
  return <OrderLoader />
}

function OrderLoader() {
  const { code = '' } = useParams()
  const order = useOrder(code)

  if (order.isPending) return <p>Đang tải đơn hàng…</p>
  if (order.isError) {
    // Đơn của người khác cũng là 404 (FR-ORD-09); mã sai định dạng là 400
    const missing = order.error instanceof ApiError && [400, 404].includes(order.error.status)
    return missing ? <NotFoundPage /> : <ErrorMessage what="đơn hàng" error={order.error} />
  }
  return <OrderView order={order.data} />
}

function OrderView({ order }: { order: OrderDetail }) {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <title>{`Đơn ${order.code} | Stride`}</title>
      <Link to="/tai-khoan/don-hang" className="text-sm underline">
        ← Đơn của tôi
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Đơn {order.code}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="text-sm text-neutral-600">
        Đặt lúc {formatDateTime(order.createdAt)} · Thanh toán khi nhận hàng
      </p>
      <ShippingAddress address={order.shippingAddress} />
      {order.note && <p className="text-sm">Ghi chú: {order.note}</p>}
      <OrderItems items={order.items} />
      <OrderSummary subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.total} />
      <div className="space-y-2">
        <h2 className="font-semibold">Trạng thái</h2>
        <StatusHistory history={order.history} />
      </div>
      {/* BR-08: khách chỉ huỷ được đơn còn chờ xác nhận */}
      {order.status === 'PENDING' && <CancelOrder code={order.code} />}
    </section>
  )
}
