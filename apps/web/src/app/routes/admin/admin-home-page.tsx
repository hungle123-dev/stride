import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import {
  adminPaymentLabel,
  BestSellers,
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
        <ButtonLink to="/admin/san-pham/moi" className="gap-2">
          <Icon name="plus" className="size-4" />
          Thêm sản phẩm
        </ButtonLink>
      </PageHeading>
      <div className="grid items-start gap-4 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Loaded query={dashboard} what="số liệu bán hàng">
            {data && <SalesPanel data={data} days={days} onDaysChange={setDays} />}
          </Loaded>
          <LatestOrders />
        </div>
        {data && (
          <div className="space-y-4">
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
