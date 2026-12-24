import type { HTMLAttributes } from 'react'

/** Khung trắng viền xám của trang quản trị; `className` đặt khoảng cách bên trong khung. */
export function Card({ className = '', ...section }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={`rounded-[10px] border border-neutral-200 bg-white p-6 ${className}`}
      {...section}
    />
  )
}
