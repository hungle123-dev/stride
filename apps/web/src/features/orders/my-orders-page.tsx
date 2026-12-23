import { Link, useSearchParams } from 'react-router'
import { formatDateTime } from '../../shared/format-date.ts'
import { formatVnd } from '../../shared/format-vnd.ts'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { readPage } from '../../shared/url-params.ts'
import { useNow } from '../../shared/use-now.ts'
import { productListPath } from '../catalog/index.ts'
import { OrderStatusBadge } from './order-status-badge.tsx'
import type { OrderSummary } from './orders-api.ts'
import { paymentStateLabel } from './payment-labels.ts'
import { useOrders } from './use-orders.ts'

/** "Đơn của tôi" (WEB-11): `/tai-khoan/don-hang?page=n`, mới nhất trước. */
export function MyOrdersPage() {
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
  const page = readPage(params)
  const orders = useOrders(page)

  if (orders.isPending) return <LoadingMessage what="đơn hàng" />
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
  const now = useNow(30_000)
  const payment = paymentStateLabel(order, now)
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
        {payment !== null && <p className="text-sm text-neutral-600">{payment}</p>}
      </div>
      <div className="flex items-center gap-4">
        <OrderStatusBadge status={order.status} />
        <span className="font-medium">{formatVnd(order.total)}</span>
      </div>
    </li>
  )
}
