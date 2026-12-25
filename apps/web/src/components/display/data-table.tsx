import type { ReactNode } from 'react'

const HEAD_CELL = 'px-4 py-3 font-medium whitespace-nowrap text-neutral-500'

interface Column {
  label: string
  /** Ẩn ở màn hẹp; ô cùng cột trong `children` ghi `hidden sm:table-cell`. */
  wideOnly?: boolean
  /** Cột nút bấm: tên cột chỉ dành cho trình đọc màn hình. */
  srOnly?: boolean
}

/** Bảng của trang quản trị: tiêu đề cột và kẻ dòng đặt ở đây, dòng do trang truyền vào. */
export function DataTable({
  columns,
  children,
  mobileRows,
}: {
  columns: Column[]
  children: ReactNode
  mobileRows?: boolean
}) {
  return (
    // Khung cuộn ngang: bảng nhiều cột không làm cả trang cuộn ngang ở màn hẹp
    <div className="relative overflow-x-auto rounded-xl border border-neutral-200 bg-white">
      <table
        data-mobile-rows={mobileRows}
        className="w-full border-collapse text-left text-sm [&_tbody_tr:not(:last-child)]:border-b [&_tbody_tr]:border-neutral-200 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle"
      >
        <thead>
          <tr className="border-b border-neutral-200 bg-neutral-50">
            {columns.map(({ label, wideOnly, srOnly }) => (
              <th
                key={label}
                className={wideOnly ? `hidden sm:table-cell ${HEAD_CELL}` : HEAD_CELL}
              >
                {srOnly ? <span className="sr-only">{label}</span> : label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
