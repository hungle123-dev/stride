import { useSearchParams } from 'react-router'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import {
  OrderBulkList,
  OrderFilterForm,
  OrderQuickFilters,
  useAdminOrders,
  useOrderCounts,
  type AdminOrderFilters,
} from '@/features/admin/index.ts'
import { readPage } from '@/utils/url-params.ts'

const FILTER_KEYS = ['status', 'from', 'to', 'q', 'needsRefund'] as const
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
      <PageHeading title="Đơn hàng" subtitle={orders.data && `${orders.data.meta.total} đơn`} />
      <OrderFilterForm
        // Đổi URL (Back, liên kết) thì form hiện đúng bộ lọc đang áp dụng
        key={params.toString()}
        filters={filters}
        onApply={(next) => setParams(next)}
      />
      <OrderQuickFilters filters={filters} counts={counts} />
      {orders.isPending ? (
        <LoadingMessage />
      ) : orders.isError ? (
        <ErrorMessage what="đơn hàng" error={orders.error} />
      ) : orders.data.meta.total === 0 ? (
        <EmptyState
          icon="bag"
          title={filtered ? 'Không có đơn nào khớp bộ lọc' : 'Chưa có đơn nào'}
        />
      ) : (
        <>
          <OrderBulkList orders={orders.data.data} />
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

function readFilters(params: URLSearchParams): AdminOrderFilters {
  const value = (key: string) => params.get(key)?.trim() ?? ''
  return {
    status: value('status'),
    from: value('from'),
    to: value('to'),
    q: value('q'),
    needsRefund: value('needsRefund') === 'true' ? 'true' : '',
    sort: value('sort'),
    page: readPage(params),
  }
}
