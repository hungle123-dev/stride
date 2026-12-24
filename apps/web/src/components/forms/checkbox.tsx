import type { InputHTMLAttributes, ReactNode } from 'react'
import { PILL_CLASS } from '@/components/forms/field-class.ts'

const LOOKS = {
  plain: { label: 'flex cursor-pointer items-center gap-3', box: 'size-5' },
  small: { label: 'flex cursor-pointer items-center gap-2 text-sm', box: 'size-4' },
  /** Viên thuốc: môn thể thao, nhóm màu ở trang quản trị. */
  pill: { label: PILL_CLASS, box: 'size-4' },
} as const

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  look?: keyof typeof LOOKS
  children: ReactNode
}

/** Ô tích, nhãn bấm được. */
export function Checkbox({ look = 'plain', children, ...input }: CheckboxProps) {
  return (
    <label className={LOOKS[look].label}>
      <input type="checkbox" className={`${LOOKS[look].box} accent-ink`} {...input} />
      {children}
    </label>
  )
}
