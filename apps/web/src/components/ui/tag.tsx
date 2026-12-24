import type { ReactNode } from 'react'

/** `plain`: nhãn thường, không có chấm; `positive`: "Đang bán", "Đang hiện" ở bảng quản trị. */
export type TagTone = 'plain' | 'positive' | 'neutral' | 'dark' | 'warning' | 'info' | 'success'

// Màu chỉ nằm ở chấm cạnh chữ, nền luôn xám: người mù màu vẫn đọc được nhờ chữ
const DOTS: Record<Exclude<TagTone, 'dark' | 'plain' | 'positive'>, string> = {
  neutral: 'bg-neutral-400',
  warning: 'bg-accent',
  info: 'bg-focus',
  success: 'bg-success',
}

const COLORS: Partial<Record<TagTone, string>> = {
  dark: 'bg-ink text-white',
  positive: 'bg-success/10 text-success',
}

/** Nhãn ngắn cạnh tên hay trong bảng: trạng thái đơn, "Đang ẩn". */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 align-middle text-xs font-medium whitespace-nowrap ${COLORS[tone] ?? 'bg-neutral-100 text-ink'}`}
    >
      {tone !== 'dark' && tone !== 'plain' && tone !== 'positive' && (
        <span aria-hidden="true" className={`size-1.5 rounded-full ${DOTS[tone]}`} />
      )}
      {children}
    </span>
  )
}
