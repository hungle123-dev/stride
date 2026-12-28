import type { ButtonHTMLAttributes, Ref } from 'react'

const TONES = {
  inverse: 'not-disabled:hover:bg-neutral-700',
  plain: 'not-disabled:hover:bg-neutral-200',
  soft: 'bg-neutral-100 not-disabled:hover:bg-neutral-200',
  white: 'bg-white not-disabled:hover:bg-neutral-200',
  outline: 'border border-neutral-300 bg-white not-disabled:hover:border-ink',
} as const

const SIZES = { sm: 'size-9', md: 'size-11', lg: 'size-12' } as const

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Tên đọc được: nút chỉ có hình nên bắt buộc. */
  label: string
  tone?: keyof typeof TONES
  size?: keyof typeof SIZES
  ref?: Ref<HTMLButtonElement>
}

/** Nút tròn chỉ có hình; `className` để đặt vị trí. */
export function IconButton({
  label,
  tone = 'plain',
  size = 'md',
  className = '',
  type = 'button',
  ...button
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`grid shrink-0 place-items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:text-neutral-300 aria-disabled:cursor-not-allowed aria-disabled:text-neutral-300 ${TONES[tone]} ${SIZES[size]} ${className}`}
      {...button}
    />
  )
}
