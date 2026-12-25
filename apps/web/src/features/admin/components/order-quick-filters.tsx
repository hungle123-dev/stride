import { LinkTabs } from '@/components/navigation/link-tabs.tsx'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import type { useOrderCounts } from '@/features/admin/api/use-admin-orders.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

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
    <LinkTabs
      label="Lọc nhanh"
      tabs={tabs.map(({ label, query, count }) => ({
        label: count === undefined ? label : `${label} · ${count}`,
        to: `/admin/don-hang${query && `?${query}`}`,
        current: current === query,
      }))}
    />
  )
}
