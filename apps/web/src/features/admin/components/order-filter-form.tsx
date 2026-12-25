import { useState } from 'react'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'

/** Ô tìm của trang đơn hàng (WEB-16, FR-ADM-05, 09): mã đơn, tên hoặc email khách, ngày đặt. */
export function OrderFilterForm({
  filters,
  onApply,
}: {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
}) {
  const [error, setError] = useState<string>()
  const apply = (params: URLSearchParams) => {
    const start = params.get('from')
    const end = params.get('to')
    const reversed = start !== null && end !== null && start > end
    setError(reversed ? 'Ngày kết thúc phải từ ngày bắt đầu trở đi.' : undefined)
    if (!reversed) onApply(params)
  }
  return (
    <div className="space-y-2">
      <FilterBar
        label="Lọc đơn hàng"
        search={{ name: 'q', placeholder: 'Mã đơn, tên hoặc email', defaultValue: filters.q }}
        onApply={apply}
      >
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <DateInput name="from" text="Từ" label="Từ ngày" defaultValue={filters.from} />
          <DateInput name="to" text="đến" label="Đến ngày" defaultValue={filters.to} />
        </div>
        {/* Tìm trong tab đang mở, giữ cách sắp xếp */}
        <input type="hidden" name="status" value={filters.status} />
        <input type="hidden" name="needsRefund" value={filters.needsRefund} />
        <input type="hidden" name="sort" value={filters.sort} />
      </FilterBar>
      <FormAlert message={error} />
    </div>
  )
}

function DateInput({
  text,
  label,
  name,
  defaultValue,
}: Record<'text' | 'label' | 'name' | 'defaultValue', string>) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-neutral-500">
      <span aria-hidden="true">{text}</span>
      <div className="min-w-0 flex-1 sm:w-40">
        <TextInput type="date" name={name} aria-label={label} defaultValue={defaultValue} />
      </div>
    </div>
  )
}
