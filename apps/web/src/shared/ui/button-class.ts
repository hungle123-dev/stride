export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'link' | 'danger-link'
/** `block`: nút chính của trang, kín bề ngang khung chứa (thêm vào giỏ, đặt hàng). */
export type ButtonSize = 'sm' | 'md' | 'block'

export interface ButtonLook {
  variant?: ButtonVariant | undefined
  size?: ButtonSize | undefined
  className?: string | undefined
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'rounded bg-neutral-900 font-medium text-white',
  secondary: 'rounded border border-neutral-300 bg-white',
  danger: 'rounded bg-red-700 font-medium text-white',
  link: 'text-sm underline',
  'danger-link': 'text-sm text-red-700 underline',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1 text-sm',
  md: 'px-4 py-2 text-sm',
  block: 'block w-full px-4 py-3 text-center',
}

/** Class của nút; `Button` và `ButtonLink` dùng chung để nút và liên kết dạng nút trông như nhau. */
export function buttonClass({ variant = 'primary', size = 'md', className }: ButtonLook): string {
  const link = variant === 'link' || variant === 'danger-link'
  return [VARIANTS[variant], link ? '' : SIZES[size], 'disabled:opacity-50', className]
    .filter(Boolean)
    .join(' ')
}
