import type { ReactNode } from 'react'

export type TagTone = 'neutral' | 'dark' | 'warning' | 'info' | 'success'

// Màu chỉ nằm ở chấm cạnh chữ, nền luôn xám: người mù màu vẫn đọc được nhờ chữ
const DOTS: Record<Exclude<TagTone, 'dark'>, string> = {
  neutral: 'bg-neutral-400',
  warning: 'bg-accent',
  info: 'bg-focus',
  success: 'bg-success',
}

/** Nhãn ngắn cạnh tên hay trong bảng: trạng thái đơn, "Đang ẩn". */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  const colors = tone === 'dark' ? 'bg-ink text-white' : 'bg-neutral-100 text-ink'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 align-middle text-xs font-medium whitespace-nowrap ${colors}`}
    >
      {tone !== 'dark' && (
        <span aria-hidden="true" className={`size-1.5 rounded-full ${DOTS[tone]}`} />
      )}
      {children}
    </span>
  )
}
