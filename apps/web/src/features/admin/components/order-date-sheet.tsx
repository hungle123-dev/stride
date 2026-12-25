import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import type { AdminOrderFilters } from '@/features/admin/api/admin-orders-api.ts'
import { readText } from '@/utils/form-data.ts'

interface OrderDateSheetProps {
  filters: AdminOrderFilters
  onApply: (params: URLSearchParams) => void
  onClose: () => void
}

/** Bộ lọc đang áp dụng với khoảng ngày mới, thành tham số URL. Lọc mới thì về trang 1. */
function withDays(filters: AdminOrderFilters, from: string, to: string): URLSearchParams {
  const next = { ...filters, from, to }
  return new URLSearchParams(
    Object.entries(next).flatMap(([key, value]) =>
      key === 'page' || value === '' ? [] : [[key, String(value)]],
    ),
  )
}

/** Chọn khoảng ngày đặt (FR-ADM-09). */
export function OrderDateSheet({ filters, onApply, onClose }: OrderDateSheetProps) {
  const [error, setError] = useState<string>()
  const apply = (from: string, to: string) => {
    onApply(withDays(filters, from, to))
    onClose()
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const from = readText(data, 'from')
    const to = readText(data, 'to')
    if (from !== '' && to !== '' && from > to) {
      setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.')
      return
    }
    apply(from, to)
  }
  return (
    <Sheet
      title="Ngày đặt"
      onClose={onClose}
      footer={
        <div className="grid gap-2">
          <Button type="submit" form="order-days">
            Áp dụng
          </Button>
          {(filters.from || filters.to) && (
            <Button variant="secondary" onClick={() => apply('', '')}>
              Bỏ lọc ngày
            </Button>
          )}
        </div>
      }
    >
      <form id="order-days" onSubmit={submit} className="space-y-5 py-5">
        <FormAlert message={error} />
        <TextField label="Từ ngày" type="date" name="from" defaultValue={filters.from} />
        <TextField label="Đến ngày" type="date" name="to" defaultValue={filters.to} />
      </form>
    </Sheet>
  )
}
