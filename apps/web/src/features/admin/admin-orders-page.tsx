import { Link, useSearchParams } from 'react-router'
import { formatDateTime } from '../../shared/format-date.ts'
import { formatVnd } from '../../shared/format-vnd.ts'
import { ORDER_STATUS_LABELS } from '../../shared/labels.ts'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { readPage } from '../../shared/url-params.ts'
import { OrderStatusBadge } from '../orders/index.ts'
import type { AdminOrderFilters } from './admin-orders-api.ts'
import { useAdminOrders } from './use-admin-orders.ts'

const FILTER_KEYS = ['status', 'from', 'to', 'q'] as const

function readFilters(params: URLSearchParams): AdminOrderFilters {
  const value = (key: string) => params.get(key)?.trim() ?? ''
  return {
    status: value('status'),
    from: value('from'),
    to: value('to'),
    q: value('q'),
    page: readPage(params),
  }
}

/** `/admin/don-hang?status&from&to&q&page` (WEB-16, FR-ADM-05): đơn của mọi khách, mới nhất trước. */
export function AdminOrdersPage() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const orders = useAdminOrders(filters)
  const filtered = FILTER_KEYS.some((key) => filters[key] !== '')

  return (
    <section className="space-y-6">
      <title>Đơn hàng | Quản trị Stride</title>
      <h1 className="text-2xl font-bold">Đơn hàng</h1>
      <FilterForm
        // Đổi URL (Back, liên kết) thì form hiện đúng bộ lọc đang áp dụng
        key={params.toString()}
        filters={filters}
        onApply={(next) => setParams(next)}
      />
      {orders.isPending ? (
        <p>Đang tải…</p>
      ) : orders.isError ? (
        <ErrorMessage what="đơn hàng" error={orders.error} />
      ) : orders.data.meta.total === 0 ? (
        <p>{filtered ? 'Không có đơn nào khớp bộ lọc.' : 'Chưa có đơn nào.'}</p>
      ) : (
        <>
          <table className="w-full border-collapse bg-white text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200">
                <th className="p-3">Mã đơn</th>
                <th className="p-3">Khách</th>
                <th className="p-3">Trạng thái</th>
                <th className="hidden p-3 sm:table-cell">Số món</th>
                <th className="p-3">Tổng</th>
                <th className="hidden p-3 sm:table-cell">Đặt lúc</th>
              </tr>
            </thead>
            <tbody>
              {orders.data.data.map((order) => (
                <tr key={order.code} className="border-b border-neutral-100">
                  <td className="p-3">
                    <Link to={`/admin/don-hang/${order.code}`} className="font-medium underline">
                      {order.code}
                    </Link>
                  </td>
                  <td className="p-3">
                    {order.customer.fullName}
                    <span className="block text-xs text-neutral-500">{order.customer.email}</span>
                  </td>
                  <td className="p-3">
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className="hidden p-3 sm:table-cell">{order.itemCount}</td>
                  <td className="p-3">{formatVnd(order.total)}</td>
                  <td className="hidden p-3 sm:table-cell">{formatDateTime(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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

function FilterForm({
  filters,
  onApply,
}: {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
}) {
  const field = 'block w-full rounded border border-neutral-300 px-3 py-2 text-sm'
  return (
    <form
      role="search"
      aria-label="Lọc đơn hàng"
      className="grid gap-3 sm:grid-cols-5 sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const next = new URLSearchParams()
        // Lọc mới thì về trang 1: không giữ `page`
        for (const key of FILTER_KEYS) {
          const value = String(data.get(key) ?? '').trim()
          if (value !== '') next.set(key, value)
        }
        onApply(next)
      }}
    >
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
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Mã đơn hoặc email</span>
        <input type="search" name="q" defaultValue={filters.q} className={field} />
      </label>
      <button type="submit" className="rounded border border-neutral-300 px-4 py-2 text-sm">
        Lọc
      </button>
    </form>
  )
}
