import type { ReactNode } from 'react'

interface Column {
  label: string
  /** Ẩn ở màn hẹp; ô cùng cột trong `children` ghi `hidden sm:table-cell`. */
  wideOnly?: boolean
}

/** Bảng của trang quản trị: tiêu đề cột và kẻ dòng đặt ở đây, dòng do trang truyền vào. */
export function DataTable({ columns, children }: { columns: Column[]; children: ReactNode }) {
  return (
    <table className="w-full border-collapse bg-white text-left text-sm [&_tbody_tr]:border-b [&_tbody_tr]:border-neutral-100 [&_td]:p-3">
      <thead>
        <tr className="border-b border-neutral-200">
          {columns.map(({ label, wideOnly }) => (
            <th key={label} className={wideOnly ? 'hidden p-3 sm:table-cell' : 'p-3'}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}
