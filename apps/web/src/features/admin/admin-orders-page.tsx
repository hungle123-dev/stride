import { Link, useSearchParams } from 'react-router'
import { readText } from '../../shared/form-data.ts'
import { formatDateTime } from '../../shared/format-date.ts'
import { formatVnd } from '../../shared/format-vnd.ts'
import { ORDER_STATUS_LABELS } from '../../shared/labels.ts'
import { Button } from '../../shared/ui/button.tsx'
import { DataTable } from '../../shared/ui/data-table.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { readPage } from '../../shared/url-params.ts'
import { OrderStatusBadge } from '../orders/index.ts'
import type { AdminOrderFilters } from './admin-orders-api.ts'
import { adminPaymentLabel, PAYMENT_METHOD_SHORT } from './admin-payment.ts'
import { useAdminOrders } from './use-admin-orders.ts'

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
              { label: 'Trạng thái' },
              { label: 'Thanh toán' },
              { label: 'Số món', wideOnly: true },
              { label: 'Tổng' },
              { label: 'Đặt lúc', wideOnly: true },
            ]}
          >
            {orders.data.data.map((order) => (
              <tr key={order.code}>
                <td>
                  <Link to={`/admin/don-hang/${order.code}`} className="font-medium underline">
                    {order.code}
                  </Link>
                </td>
                <td>
                  {order.customer.fullName}
                  <span className="block text-xs text-neutral-500">{order.customer.email}</span>
                </td>
                <td>
                  <OrderStatusBadge status={order.status} />
                </td>
                <td className="text-sm">
                  {PAYMENT_METHOD_SHORT[order.paymentMethod]}
                  <span className="block text-xs text-neutral-500">{adminPaymentLabel(order)}</span>
                </td>
                <td className="hidden sm:table-cell">{order.itemCount}</td>
                <td>{formatVnd(order.total)}</td>
                <td className="hidden sm:table-cell">{formatDateTime(order.createdAt)}</td>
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
      className="grid gap-3 sm:grid-cols-6 sm:items-end"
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
      <label className="flex items-center gap-2 text-sm sm:pb-2">
        <input
          type="checkbox"
          name="needsRefund"
          value="true"
          defaultChecked={filters.needsRefund === 'true'}
        />
        Cần hoàn tiền
      </label>
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  )
}
