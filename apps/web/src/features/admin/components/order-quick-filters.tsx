import { Link } from 'react-router'
import type { useOrderCounts } from '@/features/admin/api/use-admin-orders.ts'

const CHIP =
  'inline-flex h-9 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium hover:border-ink aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-white'

/** Ba danh sách nhân viên mở nhiều nhất, kèm số đơn đang chờ. */
export function OrderQuickFilters({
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
