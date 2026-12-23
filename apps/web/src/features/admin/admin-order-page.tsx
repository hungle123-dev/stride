import { Link, useParams } from 'react-router'
import { ApiError } from '../../shared/api-client.ts'
import { formatDateTime } from '../../shared/format-date.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { OrderSummary } from '../cart/index.ts'
import { OrderItems, OrderStatusBadge, ShippingAddress, StatusHistory } from '../orders/index.ts'
import type { AdminOrderDetail } from './admin-orders-api.ts'
import { OrderActions } from './order-actions.tsx'
import { useAdminOrder } from './use-admin-orders.ts'

/** `/admin/don-hang/{code}` (WEB-16): chi tiết đơn của mọi khách, kèm nút chuyển trạng thái. */
export function AdminOrderPage() {
  const { code = '' } = useParams()
  const order = useAdminOrder(code)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  if (order.isError) {
    const missing = order.error instanceof ApiError && [400, 404].includes(order.error.status)
    return missing ? <NotFoundPage /> : <ErrorMessage what="đơn hàng" error={order.error} />
  }
  return <OrderView order={order.data} />
}

function OrderView({ order }: { order: AdminOrderDetail }) {
  return (
    <section className="max-w-3xl space-y-6">
      <title>{`Đơn ${order.code} | Quản trị Stride`}</title>
      <Link to="/admin/don-hang" className="text-sm underline">
        ← Danh sách đơn
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Đơn {order.code}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="text-sm text-neutral-600">
        Đặt lúc {formatDateTime(order.createdAt)} · Thanh toán khi nhận hàng ·{' '}
        {order.paymentStatus === 'PAID' ? 'Đã thu tiền' : 'Chưa thu tiền'}
      </p>
      <div className="space-y-2">
        <h2 className="font-semibold">Thao tác</h2>
        <OrderActions order={order} />
      </div>
      <div className="text-sm">
        <h2 className="font-semibold">Khách hàng</h2>
        <p>
          {order.customer.fullName} · {order.customer.email}
        </p>
      </div>
      <ShippingAddress address={order.shippingAddress} />
      {order.note && <p className="text-sm">Ghi chú: {order.note}</p>}
      <OrderItems items={order.items} />
      <OrderSummary subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.total} />
      <div className="space-y-2">
        <h2 className="font-semibold">Trạng thái</h2>
        <StatusHistory history={order.history} />
      </div>
    </section>
  )
}
