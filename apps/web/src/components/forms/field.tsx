import { useId, type ReactNode } from 'react'
import { FIELD_ERROR_CLASS, LABEL_CLASS } from '@/components/forms/field-class.ts'

export interface ControlProps {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

export interface FieldProps {
  label: string
  /** Nhãn chỉ cho trình đọc màn hình (ô trong bảng, ô cạnh nút). */
  hideLabel?: boolean | undefined
  hint?: string | undefined
  error?: string | undefined
}

/**
 * Nhãn, gợi ý, lỗi quanh một ô; lỗi và gợi ý gắn vào ô qua `aria-describedby` để trình đọc màn
 * hình đọc kèm. `useId` thay vì suy từ `name`: một trang có thể có nhiều form cùng tên ô.
 */
export function Field({
  label,
  hideLabel = false,
  hint,
  error,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId()
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ')
  return (
    <div className={hideLabel ? 'space-y-1' : 'space-y-2'}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : LABEL_CLASS}>
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-neutral-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  )
}
