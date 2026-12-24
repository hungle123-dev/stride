import { Link, useSearchParams } from 'react-router'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import { productListPath } from '@/features/catalog/index.ts'
import {
  OrderStatusBadge,
  paymentStateLabel,
  useOrders,
  type OrderSummary,
} from '@/features/orders/index.ts'
import { useNow } from '@/hooks/use-now.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { readPage } from '@/utils/url-params.ts'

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
