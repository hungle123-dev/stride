import { Link } from 'react-router'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import type { useOrderCounts } from '@/features/admin/api/use-admin-orders.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

const TAB =
  'inline-flex h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-neutral-500 hover:text-ink aria-[current=true]:border-brand aria-[current=true]:font-bold aria-[current=true]:text-ink'

/** Tab trạng thái của trang đơn hàng, kèm số đơn đang chờ nhân viên. */
export function OrderQuickFilters({
  filters,
  counts,
}: {
  filters: AdminOrderFilters
  counts: ReturnType<typeof useOrderCounts>
}) {
  const current = filters.needsRefund
    ? 'needsRefund=true'
    : filters.status && `status=${filters.status}`
  const tabs = [
    { label: 'Tất cả', query: '', count: undefined },
    ...Object.entries(ORDER_STATUS_LABELS).map(([status, label]) => ({
      label,
      query: `status=${status}`,
      count: status === 'PENDING' ? counts.pending : undefined,
    })),
    { label: 'Cần hoàn tiền', query: 'needsRefund=true', count: counts.refund },
  ]
  return (
    <ul aria-label="Lọc nhanh" className="flex overflow-x-auto border-b border-neutral-200">
      {tabs.map(({ label, query, count }) => (
        <li key={label}>
          <Link
            to={`/admin/don-hang${query && `?${query}`}`}
            aria-current={current === query ? 'true' : undefined}
            className={TAB}
          >
            {label}
            {count !== undefined && ` · ${count}`}
          </Link>
        </li>
      ))}
    </ul>
  )
}
