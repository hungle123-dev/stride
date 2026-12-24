import type { ReactNode } from 'react'

const GRAY = 'bg-neutral-100 text-ink'

// Trạng thái đơn: màu chỉ nằm ở chấm cạnh chữ, nền luôn xám, nên người mù màu vẫn đọc được nhờ chữ
const TONES = {
  plain: { box: GRAY, dot: null },
  /** "Đang bán", "Đang hiện" ở bảng quản trị */
  positive: { box: 'bg-success/10 text-success', dot: null },
  dark: { box: 'bg-ink text-white', dot: null },
  neutral: { box: GRAY, dot: 'bg-neutral-400' },
  warning: { box: GRAY, dot: 'bg-accent' },
  info: { box: GRAY, dot: 'bg-focus' },
  success: { box: GRAY, dot: 'bg-success' },
} as const

export type TagTone = keyof typeof TONES

/** Nhãn ngắn cạnh tên hay trong bảng: trạng thái đơn, "Đang ẩn". */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  const { box, dot } = TONES[tone]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 align-middle text-xs font-medium whitespace-nowrap ${box}`}
    >
      {dot && <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />}
      {children}
    </span>
  )
}
