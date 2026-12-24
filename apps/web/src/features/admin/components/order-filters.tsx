import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { FIELD_CLASS } from '@/components/ui/field-class.ts'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import type { useOrderCounts } from '@/features/admin/api/use-admin-orders.ts'
import { readText } from '@/utils/form-data.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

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
