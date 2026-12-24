import type { TextareaHTMLAttributes } from 'react'
import { TEXTAREA_CLASS } from '@/components/forms/field-class.ts'
import { Field, type FieldProps } from '@/components/forms/field.tsx'

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps & { name: string }

/** Ô nhiều dòng có nhãn; cao theo `rows`. */
export function Textarea({ label, hideLabel, hint, error, ...textarea }: TextareaProps) {
  return (
    <Field label={label} hideLabel={hideLabel} hint={hint} error={error}>
      {(control) => <textarea {...control} className={TEXTAREA_CLASS} {...textarea} />}
    </Field>
  )
}
