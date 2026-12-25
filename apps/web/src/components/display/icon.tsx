import type { ReactNode } from 'react'

// Nét 1,5 px trên khung 24 px, cùng một kiểu cho mọi biểu tượng; viết tay để không thêm thư viện
const PATHS = {
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 20 20" />
    </>
  ),
  heart: (
    <path d="M12 21C9 18.8 3 14 3 8.8A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 9 2.8C21 14 15 18.8 12 21Z" />
  ),
  bag: (
    <>
      <path d="M5 8h14l1 13H4L5 8z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  'chevron-left': <path d="m15 5-7 7 7 7" />,
  'chevron-right': <path d="m9 5 7 7-7 7" />,
  'arrow-right': <path d="M4 12h16M13 5l7 7-7 7" />,
  pin: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  return: <path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" />,
  tag: (
    <>
      <path d="M3 12V4h8l10 10-8 8L3 12z" />
      <path d="M7.5 8.5h.01" />
    </>
  ),
  box: <path d="m12 3.5 8 4.3v8.4l-8 4.3-8-4.3V7.8l8-4.3zM4 7.8l8 4.4 8-4.4M12 12.2v8.3" />,
  home: <path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4v-9z" />,
  external: <path d="M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9" />,
  filter: (
    <>
      <path d="M4 8h9M18 8h2M4 16h2M11 16h9" />
      <circle cx="15.5" cy="8" r="2.5" />
      <circle cx="8.5" cy="16" r="2.5" />
    </>
  ),
  edit: <path d="M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  alert: (
    <>
      <path d="M12 4 2.5 20h19L12 4z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  star: <path d="m12 4 2.5 5.1 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L12 4z" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

/**
 * Biểu tượng chỉ để trang trí (`aria-hidden`): tên cho trình đọc màn hình nằm ở nút hay liên kết
 * chứa nó. `filled` tô kín (tim đã lưu). `className` chỉ để đặt cỡ, mặc định 24 px.
 */
export function Icon({
  name,
  filled = false,
  className = 'size-6',
}: {
  name: IconName
  filled?: boolean
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  )
}
