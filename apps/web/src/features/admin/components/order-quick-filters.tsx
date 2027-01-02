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
  const current = filters.underReview
    ? 'underReview=true'
    : filters.needsRefund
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
    { label: 'Chờ kiểm giao dịch', query: 'underReview=true', count: counts.review },
  ]
  // Đổi tab vẫn giữ từ khoá, khoảng ngày và cách sắp xếp
  const href = (query: string) => {
    const params = new URLSearchParams(query)
    for (const key of ['q', 'from', 'to', 'sort'] as const) {
      if (filters[key] !== '') params.set(key, filters[key])
    }
    const search = params.toString()
    return `/admin/don-hang${search && `?${search}`}`
  }
  return (
    <LinkTabs
      label="Lọc nhanh"
      tabs={tabs.map(({ label, query, count }) => ({
        label: count === undefined ? label : `${label} · ${count}`,
        to: href(query),
        current: current === query,
      }))}
    />
  )
}
