import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import { readText } from '@/utils/form-data.ts'

/** Ô tìm của trang đơn hàng (WEB-16, FR-ADM-05, 09): mã đơn, tên hoặc email khách, ngày đặt. */
export function OrderFilterForm({
  filters,
  onApply,
}: {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
}) {
  const [error, setError] = useState<string>()
  return (
    <form
      role="search"
      onChange={() => setError(undefined)}
      aria-label="Lọc đơn hàng"
      className="grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_10rem_10rem_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        const params = filterParams(new FormData(event.currentTarget))
        const start = params.get('from'),
          end = params.get('to')
        if (start && end && start > end) {
          setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.')
          return
        }
        setError(undefined)
        onApply(params)
      }}
    >
      <TextField
        label="Mã đơn, tên hoặc email"
        type="search"
        name="q"
        defaultValue={filters.q}
        placeholder="STR-…, tên hoặc email khách"
      />
      <TextField label="Từ ngày" type="date" name="from" defaultValue={filters.from} />
      <TextField label="Đến ngày" type="date" name="to" defaultValue={filters.to} />
      {/* Tìm trong tab đang mở, giữ cách sắp xếp */}
      <input type="hidden" name="status" value={filters.status} />
      <input type="hidden" name="needsRefund" value={filters.needsRefund} />
      <input type="hidden" name="sort" value={filters.sort} />
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
      {error && (
        <div className="col-span-full">
          <FormAlert message={error} />
        </div>
      )}
    </form>
  )
}

/** Tham số URL từ form. Lọc mới thì về trang 1, nên không giữ `page`. */
function filterParams(data: FormData): URLSearchParams {
  const params = new URLSearchParams()
  for (const key of data.keys()) {
    const value = readText(data, key)
    if (value !== '') params.set(key, value)
  }
  return params
}
