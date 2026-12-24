import { Button } from '@/components/actions/button.tsx'
import { Select } from '@/components/forms/select.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import { readText } from '@/utils/form-data.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

/** Ô lọc của trang đơn hàng (WEB-16, FR-ADM-05): mã đơn hoặc email, trạng thái, ngày đặt. */
export function OrderFilterForm({
  filters,
  onApply,
}: {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
}) {
  return (
    <form
      role="search"
      aria-label="Lọc đơn hàng"
      className="grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_10rem_10rem_10rem_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        onApply(filterParams(new FormData(event.currentTarget)))
      }}
    >
      <TextField
        label="Mã đơn hoặc email"
        type="search"
        name="q"
        defaultValue={filters.q}
        placeholder="STR-… hoặc email khách"
      />
      <Select label="Trạng thái" name="status" defaultValue={filters.status}>
        <option value="">Tất cả</option>
        {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      <TextField label="Từ ngày" type="date" name="from" defaultValue={filters.from} />
      <TextField label="Đến ngày" type="date" name="to" defaultValue={filters.to} />
      {/* Đang xem đơn cần hoàn tiền thì lọc thêm vẫn ở trong nhóm đó */}
      <input type="hidden" name="needsRefund" value={filters.needsRefund} />
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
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
