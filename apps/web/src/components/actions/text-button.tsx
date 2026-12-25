import type { ButtonHTMLAttributes, Ref } from 'react'

const TONES = {
  plain: 'hover:text-neutral-500',
  muted: 'text-neutral-500 hover:text-ink',
  underline: 'underline underline-offset-4 hover:text-neutral-500',
  // Trên nền tối (footer)
  inverse: 'hover:text-white',
} as const

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: keyof typeof TONES
  ref?: Ref<HTMLButtonElement>
}

/** Nút trông như chữ; cỡ chữ, chiều cao do `className` đặt theo chỗ đứng. */
export function TextButton({
  tone = 'plain',
  className = '',
  type = 'button',
  ...button
}: TextButtonProps) {
  return (
    <button
      type={type}
      className={`font-medium disabled:cursor-not-allowed disabled:text-neutral-400 ${TONES[tone]} ${className}`}
      {...button}
    />
  )
}
