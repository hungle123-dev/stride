import type { ReactNode, SelectHTMLAttributes } from 'react'
import { FIELD_CLASS } from '@/components/forms/field-class.ts'
import { Field, type FieldProps } from '@/components/forms/field.tsx'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & FieldProps & { children: ReactNode }

/** Ô chọn có nhãn, cùng dáng và cách gắn lỗi với `TextField`. */
export function Select({ label, hideLabel, hint, error, children, ...select }: SelectProps) {
  return (
    <Field label={label} hideLabel={hideLabel} hint={hint} error={error}>
      {(control) => (
        <select {...control} className={FIELD_CLASS} {...select}>
          {children}
        </select>
      )}
    </Field>
  )
}
