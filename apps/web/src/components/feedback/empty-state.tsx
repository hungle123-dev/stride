import type { ReactNode } from 'react'
import { Icon, type IconName } from '@/components/display/icon.tsx'

interface EmptyStateProps {
  title: string
  icon?: IconName
  /** Câu giải thích và nút đi tiếp. */
  children?: ReactNode
}

/** Danh sách trống và trang không tồn tại: tiêu đề giữa trang, rồi lối đi tiếp. */
export function EmptyState({ title, icon, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-15 text-center">
      {icon && <Icon name={icon} className="size-8" />}
      <p className="text-2xl font-bold">{title}</p>
      {children}
    </div>
  )
}
