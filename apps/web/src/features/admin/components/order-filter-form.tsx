import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import { OrderDateSheet } from './order-date-sheet.tsx'

const SORTS = [
  { value: '', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'total_desc', label: 'Tổng tiền cao' },
  { value: 'total_asc', label: 'Tổng tiền thấp' },
]

/** `2026-12-05` → `05/12`. */
const shortDay = (day: string) =>
  day === '' ? '…' : day.split('-').toReversed().slice(0, 2).join('/')

/** Ô tìm của trang đơn hàng (WEB-16, FR-ADM-05, 09): mã đơn, tên hoặc email khách, ngày đặt. */
export function OrderFilterForm({
  filters,
  onApply,
}: {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
}) {
  const [picking, setPicking] = useState(false)
  const { from, to } = filters
  return (
    <>
      <FilterBar
        label="Lọc đơn hàng"
        search={{ name: 'q', placeholder: 'Mã đơn, tên hoặc email', defaultValue: filters.q }}
        onApply={onApply}
      >
        <Button variant="secondary" onClick={() => setPicking(true)}>
          <Icon name="clock" className="mr-2 size-4" />
          {from || to ? `${shortDay(from)} – ${shortDay(to)}` : 'Ngày đặt'}
        </Button>
        <InlineSelect label="Sắp xếp đơn" name="sort" defaultValue={filters.sort}>
          {SORTS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </InlineSelect>
        {/* Tìm trong tab và khoảng ngày đang chọn */}
        <input type="hidden" name="from" value={from} />
        <input type="hidden" name="to" value={to} />
        <input type="hidden" name="status" value={filters.status} />
        <input type="hidden" name="needsRefund" value={filters.needsRefund} />
        <input type="hidden" name="underReview" value={filters.underReview} />
      </FilterBar>
      {picking && (
        <OrderDateSheet filters={filters} onApply={onApply} onClose={() => setPicking(false)} />
      )}
    </>
  )
}
