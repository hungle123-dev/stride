import type { ButtonHTMLAttributes } from 'react'

const LOOKS = {
  preview:
    'grid size-11 place-items-center rounded-md border border-transparent bg-neutral-50 hover:border-neutral-400 aria-pressed:border-ink',
  /** Thẻ chọn một trong nhiều, như phối màu ở trang quản trị. */
  tab: 'inline-flex h-12 items-center gap-3 rounded-lg border border-neutral-200 pr-4 pl-2 text-sm font-medium hover:border-ink aria-pressed:border-[1.5px] aria-pressed:border-ink',
  /** Ảnh nhỏ chọn ảnh lớn. */
  thumb:
    'block size-19 overflow-hidden border-b-2 border-transparent bg-neutral-100 aria-pressed:border-ink',
  /** Ảnh nhỏ đổi màu dưới thẻ sản phẩm. */
  swatch:
    'block size-11 overflow-hidden border-b-2 border-transparent bg-neutral-100 aria-pressed:border-ink',
  /** Tab gạch chân, như "Doanh số | Số đơn" ở trang tổng quan. */
  underline:
    'h-10 border-b-2 border-transparent text-sm font-medium text-neutral-500 aria-pressed:border-brand aria-pressed:font-bold aria-pressed:text-ink',
} as const

interface ToggleButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pressed: boolean
  look: keyof typeof LOOKS
}

/** Nút giữ trạng thái chọn (`aria-pressed`). */
export function ToggleButton({ pressed, look, ...button }: ToggleButtonProps) {
  return <button type="button" aria-pressed={pressed} className={LOOKS[look]} {...button} />
}
