import type { InputHTMLAttributes, Ref } from 'react'
import { FIELD_CLASS, INLINE_FIELD_CLASS } from '@/components/forms/field-class.ts'

const LOOKS = {
  field: FIELD_CLASS,
  /** Ô nhỏ trong bảng, cạnh nút; `className` đặt bề ngang. */
  inline: INLINE_FIELD_CLASS,
  /** Không viền: nằm trong một khung đã có viền, như ô tìm kiếm ở header. */
  bare: 'bg-transparent font-medium placeholder:text-neutral-500 focus-visible:outline-none',
} as const

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  look?: keyof typeof LOOKS
  ref?: Ref<HTMLInputElement>
}

/** Ô nhập một dòng, chưa có nhãn: dùng trong `Field`, hoặc kèm `aria-label`. */
export function TextInput({ look = 'field', className = '', ...input }: TextInputProps) {
  return <input className={`${LOOKS[look]} ${className}`} {...input} />
}
