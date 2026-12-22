import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import type { OrderSummary } from '../api/orders.ts'
import { OrderStatusBadge } from '../components/order/order-status.tsx'
import { ErrorMessage } from '../components/ui/error-message.tsx'
import { Pagination } from '../components/ui/pagination.tsx'
import { useOrders } from '../hooks/use-orders.ts'
import { useSession } from '../hooks/use-session.ts'
import { productListPath } from '../lib/catalog-links.ts'
import { formatDateTime } from '../lib/format-date.ts'
import { formatVnd } from '../lib/format-vnd.ts'

/** "Đơn của tôi" (WEB-11): `/tai-khoan/don-hang?page=n`, mới nhất trước. */
export function MyOrdersPage() {
  const { user, isPending } = useSession()
  const location = useLocation()

  if (isPending) return <p>Đang tải…</p>
  if (user === null) {
    const back = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/dang-nhap?tiep=${back}`} replace />
  }
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <title>Đơn của tôi | Stride</title>
      <h1 className="text-2xl font-bold">Đơn của tôi</h1>
      <OrderList />
    </section>
  )
}

function OrderList() {
  const [params] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)
  const orders = useOrders(page)

  if (orders.isPending) return <p>Đang tải đơn hàng…</p>
  if (orders.isError) return <ErrorMessage what="đơn hàng" error={orders.error} />
  if (orders.data.meta.total === 0) {
    return (
      <p>
        Bạn chưa có đơn hàng nào.{' '}
        <Link to={productListPath()} className="underline">
          Bắt đầu mua sắm
        </Link>
      </p>
    )
  }
  return (
    <>
      <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
        {orders.data.data.map((order) => (
          <OrderRow key={order.code} order={order} />
        ))}
      </ul>
      <Pagination params={params} page={page} totalPages={orders.data.meta.totalPages} />
    </>
  )
}

function OrderRow({ order }: { order: OrderSummary }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="space-y-1">
        <Link to={`/tai-khoan/don-hang/${order.code}`} className="font-medium hover:underline">
          {order.code}
        </Link>
        <p className="text-sm text-neutral-600">
          {formatDateTime(order.createdAt)} · {order.firstItem.productName}
          {order.itemCount > 1 && ` và ${order.itemCount - 1} món khác`}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <OrderStatusBadge status={order.status} />
        <span className="font-medium">{formatVnd(order.total)}</span>
      </div>
    </li>
  )
}
