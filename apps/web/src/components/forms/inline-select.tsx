import type { ReactNode, SelectHTMLAttributes } from 'react'

/** Ô chọn gọn trên thanh công cụ; nhãn chỉ cho trình đọc màn hình (sắp xếp ở trang danh sách). */
export function InlineSelect({
  label,
  children,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <select
      aria-label={label}
      className="h-(--button-height) min-w-0 max-w-full sm:min-w-44 cursor-pointer rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium hover:border-ink"
      {...select}
    >
      {children}
    </select>
  )
}
