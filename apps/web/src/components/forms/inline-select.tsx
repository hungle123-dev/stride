import type { ReactNode, SelectHTMLAttributes } from 'react'

/** Ô chọn không viền, nhãn đứng cùng dòng (sắp xếp ở trang danh sách). */
export function InlineSelect({
  label,
  children,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 font-medium">
      {label}
      <select className="h-11 cursor-pointer bg-transparent font-medium" {...select}>
        {children}
      </select>
    </label>
  )
}
