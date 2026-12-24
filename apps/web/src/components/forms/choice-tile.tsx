import type { InputHTMLAttributes, ReactNode } from 'react'

const TILE =
  'has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-focus transition-colors'

const LOOKS = {
  /** Phần hiện ra do `children` tự vẽ theo `peer-checked` (bộ lọc size, màu, danh mục). */
  bare: 'relative block cursor-pointer',
  stacked: 'relative flex cursor-pointer flex-col items-center gap-1 text-xs',
  /** Ô size ở trang chi tiết. */
  box: `relative grid h-12 cursor-pointer place-items-center rounded border border-neutral-200 hover:border-ink has-checked:border-[1.5px] has-disabled:cursor-not-allowed has-disabled:bg-neutral-100 has-disabled:text-neutral-400 has-disabled:hover:border-neutral-200 ${TILE}`,
  /** Ảnh chọn phối màu. */
  thumb: `relative cursor-pointer overflow-hidden rounded border-[1.5px] border-transparent hover:border-neutral-300 ${TILE}`,
} as const

interface ChoiceTileProps extends InputHTMLAttributes<HTMLInputElement> {
  type: 'radio' | 'checkbox'
  look: keyof typeof LOOKS
  children: ReactNode
}

/**
 * Ô chọn vẽ bằng hình. Ô thật trong suốt và phủ kín (không thu về 1 px kiểu `sr-only`), để bấm
 * vào đâu cũng trúng chính nó.
 */
export function ChoiceTile({ look, children, ...input }: ChoiceTileProps) {
  return (
    <label className={LOOKS[look]}>
      <input
        className="peer absolute inset-0 size-full cursor-[inherit] appearance-none opacity-0"
        {...input}
      />
      {children}
    </label>
  )
}
