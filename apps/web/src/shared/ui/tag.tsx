import type { ReactNode } from 'react'

export type TagTone = 'neutral' | 'dark' | 'warning' | 'info' | 'success'

const TONES: Record<TagTone, string> = {
  neutral: 'bg-neutral-200 text-neutral-700',
  dark: 'bg-neutral-900 text-white',
  warning: 'bg-amber-100 text-amber-900',
  info: 'bg-blue-100 text-blue-900',
  success: 'bg-green-100 text-green-900',
}

/** Nhãn ngắn cạnh tên hay trong bảng: trạng thái đơn, "Đang ẩn". */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return (
    <span className={`rounded px-2 py-0.5 align-middle text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  )
}
