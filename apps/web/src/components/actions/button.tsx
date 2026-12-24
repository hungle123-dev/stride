import type { ButtonHTMLAttributes, Ref } from 'react'
import { buttonClass, type ButtonLook } from '@/components/actions/button-class.ts'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLook {
  ref?: Ref<HTMLButtonElement>
}

/** Nút theo biến thể của 10-quy-uoc-code mục 3.2. Mặc định `type="button"`: nút gửi form ghi rõ `submit`. */
export function Button({ variant, size, className, type = 'button', ...button }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...button} />
}
