import type { FormEvent, ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { readText } from '@/utils/form-data.ts'

interface FilterBarProps {
  label: string
  /** Tên tham số URL của ô tìm và chữ gợi ý trong ô. */
  search: { name: string; placeholder: string; defaultValue: string; label?: string }
  /** Ô chọn đi kèm; `name` của chúng cũng thành tham số URL. */
  children?: ReactNode
  onApply: (params: URLSearchParams) => void
}

/** Một hàng lọc của bảng quản trị: ô tìm chiếm phần còn lại, ô chọn, nút. */
export function FilterBar({ label, search, children, onApply }: FilterBarProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    // Lọc mới thì về trang 1: form không có `page`
    const params = new URLSearchParams()
    for (const key of data.keys()) {
      const value = readText(data, key)
      if (value !== '') params.set(key, value)
    }
    onApply(params)
  }
  return (
    <form
      role="search"
      aria-label={label}
      onSubmit={submit}
      // Ô chọn áp dụng ngay; ô gõ chữ chờ Enter hoặc nút Tìm
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit()
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <div className="min-w-60 flex-1">
        <TextField
          label={search.label ?? search.placeholder}
          hideLabel
          type="search"
          name={search.name}
          placeholder={search.placeholder}
          defaultValue={search.defaultValue}
        />
      </div>
      {children}
      <Button type="submit" variant="secondary">
        <Icon name="search" className="mr-2 size-4" />
        Tìm
      </Button>
    </form>
  )
}
