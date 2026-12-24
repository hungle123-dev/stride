import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { FIELD_CLASS, FIELD_ERROR_CLASS, LABEL_CLASS } from '@/components/forms/field-class.ts'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  name: string
  label: string
  error?: string | undefined
  children: ReactNode
}

/** Ô chọn có nhãn, cùng dáng và cách gắn lỗi với `TextField`. */
export function Select({ name, label, error, children, ...select }: SelectProps) {
  const id = useId()
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <select
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={FIELD_CLASS}
        {...select}
      >
        {children}
      </select>
      {error && (
        <p id={`${id}-error`} className={FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  )
}
