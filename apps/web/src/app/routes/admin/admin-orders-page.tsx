import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { DataTable } from '@/components/ui/data-table.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { FIELD_CLASS } from '@/components/ui/field-class.ts'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import {
  adminPaymentLabel,
  PAYMENT_METHOD_SHORT,
  useAdminOrders,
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
  const filtered = FILTER_KEYS.some((key) => filters[key] !== '')

  return (
    <section className="space-y-6">
      <title>Đơn hàng | Quản trị Stride</title>
      <h1 className="text-3xl font-medium">Đơn hàng</h1>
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
  const field = FIELD_CLASS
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
