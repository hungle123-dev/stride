import type { ReactNode } from 'react'

// Mỗi trạng thái một màu chữ trên nền nhạt cùng màu (mock Studio); luôn có chữ, không chỉ màu
const TONES = {
  plain: 'bg-neutral-100 text-ink',
  /** "Đang bán", "Đang hiện" ở bảng quản trị */
  positive: 'bg-success-soft text-success',
  dark: 'bg-ink text-white',
  neutral: 'bg-neutral-100 text-ink',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
} as const

export type TagTone = keyof typeof TONES

/** Nhãn ngắn cạnh tên hay trong bảng: trạng thái đơn, "Đang ẩn". */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-[5px] px-2 py-0.5 align-middle text-xs font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  )
}
