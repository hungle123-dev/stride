import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { DataTable } from '@/components/ui/data-table.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { FIELD_CLASS } from '@/components/ui/field-class.ts'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { PageHeading } from '@/components/ui/page-heading.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import {
  adminPaymentLabel,
  needsRefund,
  PAYMENT_METHOD_SHORT,
  useAdminOrders,
  useOrderCounts,
  type AdminOrderFilters,
} from '@/features/admin/index.ts'
import { OrderStatusBadge } from '@/features/orders/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'
import { readPage } from '@/utils/url-params.ts'

const FILTER_KEYS = ['status', 'from', 'to', 'q', 'needsRefund'] as const

function readFilters(params: URLSearchParams): AdminOrderFilters {
  const value = (key: string) => params.get(key)?.trim() ?? ''
  return {
    status: value('status'),
    from: value('from'),
    to: value('to'),
    q: value('q'),
    needsRefund: value('needsRefund') === 'true' ? 'true' : '',
    page: readPage(params),
  }
}

/** `/admin/don-hang?status&from&to&q&page` (WEB-16, FR-ADM-05): đơn của mọi khách, mới nhất trước. */
export function AdminOrdersPage() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const orders = useAdminOrders(filters)
  const counts = useOrderCounts()
  const filtered = FILTER_KEYS.some((key) => filters[key] !== '')

  return (
    <section className="space-y-6">
      <title>Đơn hàng | Quản trị Stride</title>
      <PageHeading
        title="Đơn hàng"
        subtitle={
          counts.pending !== undefined &&
          counts.refund !== undefined &&
          `${counts.pending} đơn chờ xác nhận · ${counts.refund} đơn cần hoàn tiền`
        }
      />
      <FilterForm
        // Đổi URL (Back, liên kết) thì form hiện đúng bộ lọc đang áp dụng
        key={params.toString()}
        filters={filters}
        onApply={(next) => setParams(next)}
      />
      <QuickFilters current={params.toString()} counts={counts} />
      {orders.isPending ? (
        <LoadingMessage />
      ) : orders.isError ? (
        <ErrorMessage what="đơn hàng" error={orders.error} />
      ) : orders.data.meta.total === 0 ? (
        <p>{filtered ? 'Không có đơn nào khớp bộ lọc.' : 'Chưa có đơn nào.'}</p>
      ) : (
        <>
          <DataTable
            columns={[
              { label: 'Mã đơn' },
              { label: 'Khách' },
              { label: 'Đặt lúc', wideOnly: true },
              { label: 'Số món', wideOnly: true },
              { label: 'Tổng' },
              { label: 'Thanh toán' },
              { label: 'Trạng thái' },
            ]}
          >
            {orders.data.data.map((order) => (
              <tr key={order.code} className={needsRefund(order) ? 'bg-accent/5' : ''}>
                <td>
                  <Link
                    to={`/admin/don-hang/${order.code}`}
                    className="font-medium hover:text-neutral-500"
                  >
                    {order.code}
                  </Link>
                </td>
                <td>
                  {order.customer.fullName}
                  <span className="block text-xs text-neutral-500">{order.customer.email}</span>
                </td>
                <td className="hidden sm:table-cell">{formatDateTime(order.createdAt)}</td>
                <td className="hidden sm:table-cell">{order.itemCount}</td>
                <td className="font-medium">{formatVnd(order.total)}</td>
                <td className={needsRefund(order) ? 'text-accent' : ''}>
                  {PAYMENT_METHOD_SHORT[order.paymentMethod]} ·{' '}
                  <span>{adminPaymentLabel(order)}</span>
                </td>
                <td>
                  <OrderStatusBadge status={order.status} />
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination
            params={params}
            page={filters.page}
            totalPages={orders.data.meta.totalPages}
          />
        </>
      )}
    </section>
  )
}

const CHIP =
  'inline-flex h-9 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium hover:border-ink aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-white'

/** Ba danh sách nhân viên mở nhiều nhất, kèm số đơn đang chờ. */
function QuickFilters({
  current,
  counts,
}: {
  current: string
  counts: ReturnType<typeof useOrderCounts>
}) {
  const chips = [
    { label: 'Tất cả', query: '', count: undefined },
    { label: 'Chờ xác nhận', query: 'status=PENDING', count: counts.pending },
    { label: 'Cần hoàn tiền', query: 'needsRefund=true', count: counts.refund },
  ]
  return (
    <ul aria-label="Lọc nhanh" className="flex flex-wrap gap-2">
      {chips.map(({ label, query, count }) => (
        <li key={label}>
          <Link
            to={`/admin/don-hang${query && `?${query}`}`}
            aria-current={current === query ? 'true' : undefined}
            className={CHIP}
          >
            {label}
            {count !== undefined && ` · ${count}`}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function FilterForm({
  filters,
  onApply,
}: {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
}) {
  const field = FIELD_CLASS
  return (
    <form
      role="search"
      aria-label="Lọc đơn hàng"
      className="grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_10rem_10rem_10rem_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const next = new URLSearchParams()
        // Lọc mới thì về trang 1: không giữ `page`
        for (const key of FILTER_KEYS) {
          const value = readText(data, key)
          if (value !== '') next.set(key, value)
        }
        onApply(next)
      }}
    >
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Mã đơn hoặc email</span>
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          placeholder="STR-… hoặc email khách"
          className={field}
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Trạng thái</span>
        <select name="status" defaultValue={filters.status} className={field}>
          <option value="">Tất cả</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Từ ngày</span>
        <input type="date" name="from" defaultValue={filters.from} className={field} />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Đến ngày</span>
        <input type="date" name="to" defaultValue={filters.to} className={field} />
      </label>
      {/* Đang xem đơn cần hoàn tiền thì lọc thêm vẫn ở trong nhóm đó */}
      <input type="hidden" name="needsRefund" value={filters.needsRefund} />
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  )
}
