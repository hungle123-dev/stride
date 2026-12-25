import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import {
  adminPaymentLabel,
  BestSellers,
  ExportButton,
  PAYMENT_METHOD_SHORT,
  SalesPanel,
  useDashboard,
  useLatestOrders,
  WorkQueue,
} from '@/features/admin/index.ts'
import { OrderStatusBadge } from '@/features/orders/index.ts'
import { useNow } from '@/hooks/use-now.ts'
import { formatLongDate } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

const ROWS = 5

/** `/admin`: doanh số, việc cần làm, đơn mới nhất và hàng bán chạy (FR-ADM-08). */
export function AdminHomePage() {
  const today = formatLongDate(useNow(60_000))
  const [days, setDays] = useState(7)
  const dashboard = useDashboard(days)
  const { data } = dashboard
  return (
    <section className="space-y-6">
      <title>Tổng quan | Quản trị Stride</title>
      <PageHeading title="Tổng quan" subtitle={today}>
        <div className="flex flex-wrap gap-2">
          <ExportButton />
          <ButtonLink to="/admin/san-pham/moi" className="gap-2">
            <Icon name="plus" className="size-4" />
            Thêm sản phẩm
          </ButtonLink>
        </div>
      </PageHeading>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Loaded query={dashboard} what="số liệu bán hàng">
            {data && <SalesPanel data={data} days={days} onDaysChange={setDays} />}
          </Loaded>
          <LatestOrders />
        </div>
        {data && (
          <div className="min-w-0 space-y-4 max-xl:order-first">
            <WorkQueue queue={data.queue} />
            <BestSellers items={data.bestSellers} days={data.days} />
          </div>
        )}
      </div>
    </section>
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
        <h2 className="font-semibold">{title}</h2>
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
  query: { isPending: boolean; error: Error | null; data: unknown; refetch: () => Promise<unknown> }
  what: string
  children: ReactNode
}) {
  if (query.error)
    return (
      <div className="space-y-3">
        <ErrorMessage what={what} error={query.error} />
        <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
          Thử lại
        </Button>
        {query.data !== undefined && children}
      </div>
    )
  return query.isPending ? <LoadingMessage what={what} /> : children
}

function LatestOrders() {
  const query = useLatestOrders()
  const orders = query.data?.data.slice(0, ROWS) ?? []
  return (
    <Panel title="Đơn mới nhất" to="/admin/don-hang" all="Tất cả đơn">
      <Loaded query={query} what="đơn mới nhất">
        {query.data && orders.length === 0 ? (
          <p className="py-6 text-sm text-neutral-600">Chưa có đơn hàng.</p>
        ) : (
          <DataTable
            mobileRows
            columns={[
              { label: 'Mã đơn' },
              { label: 'Khách', wideOnly: true },
              { label: 'Tổng' },
              { label: 'Trạng thái' },
            ]}
          >
            {orders.map((order) => (
              <tr key={order.code}>
                <td data-layout="full" data-title="Mã đơn">
                  <Link
                    to={`/admin/don-hang/${order.code}`}
                    className="font-medium hover:text-neutral-500"
                  >
                    {order.code}
                  </Link>
                </td>
                <td className="hidden sm:table-cell">{order.customer.fullName}</td>
                <td data-title="Tổng">{formatVnd(order.total)}</td>
                <td data-title="Trạng thái">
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
        )}
      </Loaded>
    </Panel>
  )
}
