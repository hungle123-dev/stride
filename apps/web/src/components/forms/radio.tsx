import type { InputHTMLAttributes, ReactNode } from 'react'

interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children: ReactNode
}

/** Một lựa chọn trong nhóm; bọc nhóm bằng `fieldset` có `legend`. */
export function Radio({ children, ...input }: RadioProps) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <input type="radio" className="size-5 accent-ink" {...input} />
      {children}
    </label>
  )
}
