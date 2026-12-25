export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'link' | 'danger-link'
/** `block`: nút chính của trang, kín bề ngang khung chứa (thêm vào giỏ, đặt hàng). */
export type ButtonSize = 'sm' | 'md' | 'block'

export interface ButtonLook {
  variant?: ButtonVariant | undefined
  size?: ButtonSize | undefined
  className?: string | undefined
}

// Viên thuốc ở trang khách, góc 6 px ở trang quản trị (`--control-radius`, index.css); `not-disabled:hover` để nút bị khoá không đổi màu khi rê chuột
const PILL =
  'items-center justify-center rounded-(--control-radius) font-medium motion-safe:transition-colors'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `${PILL} bg-ink text-white not-disabled:hover:bg-neutral-500 disabled:bg-neutral-200 disabled:text-neutral-500`,
  secondary: `${PILL} border-[1.5px] border-neutral-300 bg-white not-disabled:hover:border-ink disabled:text-neutral-400`,
  danger: `${PILL} bg-danger text-white not-disabled:hover:bg-danger/80 disabled:bg-neutral-200 disabled:text-neutral-500`,
  link: 'text-sm font-medium underline underline-offset-4 hover:text-neutral-500',
  'danger-link':
    'text-sm font-medium text-danger underline underline-offset-4 hover:text-danger/80',
}

// Cao 36 / 46 / 52 px; `md` theo `--button-height` nên trang quản trị tự thấp hơn (index.css)
const SIZES: Record<ButtonSize, string> = {
  sm: 'inline-flex h-9 px-4 text-sm max-md:h-11',
  md: 'inline-flex h-(--button-height) px-6 text-(length:--control-text)',
  block: 'flex h-13 w-full px-6 text-base',
}

/** Class của nút; `Button` và `ButtonLink` dùng chung để nút và liên kết dạng nút trông như nhau. */
export function buttonClass({ variant = 'primary', size = 'md', className }: ButtonLook): string {
  const link = variant === 'link' || variant === 'danger-link'
  // Liên kết dạng chữ cao 44 px ở màn cảm ứng hẹp
  return [
    VARIANTS[variant],
    link ? 'max-md:inline-flex max-md:min-h-11 max-md:items-center' : SIZES[size],
    'disabled:cursor-not-allowed',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}
