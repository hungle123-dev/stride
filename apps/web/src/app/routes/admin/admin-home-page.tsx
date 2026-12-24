import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import {
  adminPaymentLabel,
  DEFAULT_THRESHOLD,
  PAYMENT_METHOD_SHORT,
  useAdminReviews,
  useLatestOrders,
  useLowStock,
  useOrderCounts,
} from '@/features/admin/index.ts'
import { OrderStatusBadge } from '@/features/orders/index.ts'
import { useNow } from '@/hooks/use-now.ts'
import { formatLongDate } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

const ROWS = 5

/** `/admin`: việc cần làm ngay, đơn mới nhất và size sắp hết. */
export function AdminHomePage() {
  const today = formatLongDate(useNow(60_000))
  return (
    <section className="space-y-6">
      <title>Tổng quan | Quản trị Stride</title>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-500">{today}</p>
          <h1 className="text-3xl font-medium">Tổng quan</h1>
        </div>
        <ButtonLink to="/admin/san-pham/moi" className="gap-2">
          <Icon name="plus" className="size-4" />
          Thêm sản phẩm
        </ButtonLink>
      </div>
      <Counters today={today} />
      <div className="grid items-start gap-4 xl:grid-cols-[2fr_1fr]">
        <LatestOrders />
        <LowStock />
      </div>
    </section>
  )
}

function Counters({ today }: { today: string }) {
  const { pending, refund } = useOrderCounts()
  const lowStock = useLowStock(DEFAULT_THRESHOLD, 1).data?.meta.total
  // API không lọc đánh giá theo ngày: đếm trong trang đầu, vì danh sách mới nhất trước
  const reviews = useAdminReviews({ product: '', status: '', page: 1 }).data
  const newReviews = reviews?.data.filter(({ createdAt }) => formatLongDate(createdAt) === today)
  // Cả trang đầu đều là của hôm nay và còn trang sau: con số thật có thể lớn hơn
  const maybeMore =
    newReviews?.length === reviews?.data.length && (reviews?.meta.totalPages ?? 1) > 1
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Counter
        label="Đơn chờ xác nhận"
        value={pending}
        to="/admin/don-hang?status=PENDING"
        action="Xem và xác nhận"
      />
      <Counter
        label="Cần hoàn tiền"
        value={refund}
        to="/admin/don-hang?needsRefund=true"
        action="Tiền đã thu cần trả lại"
        alert={refund !== undefined && refund > 0}
      />
      <Counter
        label="Size sắp hết hàng"
        value={lowStock}
        to="/admin/ton-kho"
        action={`Còn từ ${DEFAULT_THRESHOLD} trở xuống`}
      />
      <Counter
        label="Đánh giá mới hôm nay"
        value={maybeMore ? `${newReviews?.length}+` : newReviews?.length}
        to="/admin/danh-gia"
        action="Xem đánh giá"
      />
    </ul>
  )
}

interface CounterProps {
  label: string
  /** undefined: đang tải hoặc tải lỗi. */
  value: number | string | undefined
  to: string
  action: string
  alert?: boolean
}

function Counter({ label, value, to, action, alert = false }: CounterProps) {
  return (
    <li
      className={`relative rounded-xl border bg-white p-6 hover:border-ink ${alert ? 'border-accent text-accent' : 'border-neutral-200'}`}
    >
      <p className={`text-sm ${alert ? '' : 'text-neutral-500'}`}>{label}</p>
      <p className="font-display-caps my-1 text-5xl">{value ?? '–'}</p>
      <Link to={to} className="text-sm font-medium text-ink after:absolute after:inset-0">
        {action} <span aria-hidden="true">→</span>
      </Link>
    </li>
  )
}

function Panel({
  title,
  to,
  all,
  children,
}: Record<'title' | 'to' | 'all', string> & { children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="font-medium">{title}</h2>
        <Link to={to} className="text-sm font-medium hover:text-neutral-500">
          {all}
        </Link>
      </div>
      {children}
    </section>
  )
}

/** Bảng rỗng chỉ được hiện khi đã tải xong: đang tải và tải lỗi phải nói khác đi. */
function Loaded({
  query,
  what,
  children,
}: {
  query: { isPending: boolean; error: Error | null; data: unknown }
  what: string
  children: ReactNode
}) {
  if (query.error && !query.data) return <ErrorMessage what={what} error={query.error} />
  return query.isPending ? <LoadingMessage what={what} /> : children
}

function LatestOrders() {
  const query = useLatestOrders()
  const orders = query.data?.data.slice(0, ROWS) ?? []
  return (
    <Panel title="Đơn mới nhất" to="/admin/don-hang" all="Tất cả đơn">
      <Loaded query={query} what="đơn mới nhất">
        <DataTable
          columns={[
            { label: 'Mã đơn' },
            { label: 'Khách', wideOnly: true },
            { label: 'Tổng' },
            { label: 'Trạng thái' },
          ]}
        >
          {orders.map((order) => (
            <tr key={order.code}>
              <td>
                <Link
                  to={`/admin/don-hang/${order.code}`}
                  className="font-medium hover:text-neutral-500"
                >
                  {order.code}
                </Link>
              </td>
              <td className="hidden sm:table-cell">{order.customer.fullName}</td>
              <td>{formatVnd(order.total)}</td>
              <td>
                <OrderStatusBadge status={order.status} />
                <span
                  className={`block pt-1 text-xs ${order.needsRefund ? 'text-accent' : 'text-neutral-500'}`}
                >
                  {PAYMENT_METHOD_SHORT[order.paymentMethod]} · {adminPaymentLabel(order)}
                </span>
              </td>
            </tr>
          ))}
        </DataTable>
      </Loaded>
    </Panel>
  )
}

function LowStock() {
  const query = useLowStock(DEFAULT_THRESHOLD, 1)
  const rows = query.data?.data.slice(0, ROWS) ?? []
  return (
    <Panel title="Sắp hết hàng" to="/admin/ton-kho" all="Tất cả">
      <Loaded query={query} what="size sắp hết">
        <DataTable columns={[{ label: 'Size' }, { label: 'Tồn' }]}>
          {rows.map((sku) => (
            <tr key={sku.id}>
              <td>
                {sku.colorway.product.name} · {sku.colorway.name} · {sku.size}
              </td>
              <td className={`font-medium ${sku.stock === 0 ? 'text-danger' : ''}`}>{sku.stock}</td>
            </tr>
          ))}
        </DataTable>
      </Loaded>
    </Panel>
  )
}
