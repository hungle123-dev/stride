import type { ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FIELD_CLASS } from '@/components/forms/field-class.ts'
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
      <Field label="Mã đơn hoặc email">
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          placeholder="STR-… hoặc email khách"
          className={FIELD_CLASS}
        />
      </Field>
      <Field label="Trạng thái">
        <select name="status" defaultValue={filters.status} className={FIELD_CLASS}>
          <option value="">Tất cả</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Từ ngày">
        <input type="date" name="from" defaultValue={filters.from} className={FIELD_CLASS} />
      </Field>
      <Field label="Đến ngày">
        <input type="date" name="to" defaultValue={filters.to} className={FIELD_CLASS} />
      </Field>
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

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-1 text-sm">
      <span className="block font-medium">{label}</span>
      {children}
    </label>
  )
}
