import type { ReactNode } from 'react'

interface PageHeadingProps {
  title: ReactNode
  /** Dòng xám dưới tiêu đề: con số chính của trang. */
  subtitle?: ReactNode
  /** Bên phải: nút chính hay ô lọc của trang. */
  children?: ReactNode
}

/** Đầu trang quản trị: tiêu đề, một dòng tóm tắt, thao tác chính bên phải. */
export function PageHeading({ title, subtitle, children }: PageHeadingProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-medium">{title}</h1>
        {/* Luôn có dòng này: số liệu tải xong không đẩy bảng xuống */}
        <p className="min-h-5 text-sm text-neutral-500">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}
