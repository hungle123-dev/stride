import { Link, useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { productListPath } from '@/features/catalog/index.ts'
import {
  OrderStatusBadge,
  PAYMENT_METHOD_LABELS,
  paymentStateLabel,
  useOrders,
  type OrderSummary,
} from '@/features/orders/index.ts'
import { useNow } from '@/hooks/use-now.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { readPage } from '@/utils/url-params.ts'

/** "Đơn hàng" (WEB-11): `/tai-khoan/don-hang?page=n`, mới nhất trước. */
export function MyOrdersPage() {
  return (
    <section className="space-y-9">
      <title>Đơn hàng | Stride</title>
      <h1 className="font-display-caps text-5xl">Đơn hàng</h1>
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
      <div className="space-y-6 rounded-xl bg-neutral-100 px-6 py-15 text-center">
        <p>Bạn chưa có đơn hàng nào.</p>
        <ButtonLink to={productListPath()}>Bắt đầu mua sắm</ButtonLink>
      </div>
    )
  }
  return (
    <>
      <ul className="space-y-4">
        {orders.data.data.map((order) => (
          <OrderCard key={order.code} order={order} />
        ))}
      </ul>
      <Pagination params={params} page={page} totalPages={orders.data.meta.totalPages} />
    </>
  )
}

function OrderCard({ order }: { order: OrderSummary }) {
  const now = useNow(30_000)
  const payment = paymentStateLabel(order, now)
  const detail = `/tai-khoan/don-hang/${order.code}`
  return (
    <li className="space-y-6 rounded-xl border border-neutral-200 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link to={detail} className="font-medium hover:text-neutral-500">
            {order.code}
          </Link>
          <p className="text-sm text-neutral-500">
            Đặt lúc {formatDateTime(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          </p>
          {payment !== null && <p className="text-sm text-neutral-500">{payment}</p>}
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4 text-sm">
          {order.firstItem.imageUrl ? (
            <img
              src={order.firstItem.imageUrl}
              alt=""
              className="size-18 shrink-0 rounded-lg bg-neutral-100 object-cover"
            />
          ) : (
            <div className="size-18 shrink-0 rounded-lg bg-neutral-100" aria-hidden="true" />
          )}
          <p>
            {order.firstItem.productName}
            {order.itemCount > 1 && (
              <span className="text-neutral-500"> và {order.itemCount - 1} món khác</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-2">
            <span className="text-neutral-500">Tổng </span>
            <span className="font-medium">{formatVnd(order.total)}</span>
          </p>
          {/* BR-08: chỉ đơn còn chờ xác nhận; bước xác nhận huỷ nằm ở trang chi tiết */}
          {order.status === 'PENDING' && (
            <ButtonLink
              to={`${detail}?huy=1`}
              size="sm"
              variant="secondary"
              aria-label={`Huỷ đơn ${order.code}`}
            >
              Huỷ đơn
            </ButtonLink>
          )}
          <ButtonLink to={detail} size="sm" aria-label={`Xem chi tiết đơn ${order.code}`}>
            Xem chi tiết
          </ButtonLink>
        </div>
      </div>
    </li>
  )
}
