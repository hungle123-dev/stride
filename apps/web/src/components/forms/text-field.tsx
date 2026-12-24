import { useId, useState, type InputHTMLAttributes, type Ref } from 'react'
import { FIELD_CLASS, FIELD_ERROR_CLASS, LABEL_CLASS } from '@/components/forms/field-class.ts'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  name: string
  label: string
  error?: string | undefined
  hint?: string
  ref?: Ref<HTMLInputElement>
}

/** Ô nhập có nhãn; lỗi và gợi ý gắn vào ô qua aria-describedby để trình đọc màn hình đọc kèm. Mật khẩu có nút hiện chữ. */
export function TextField({ name, label, error, hint, type, ...input }: TextFieldProps) {
  // useId thay vì suy từ name: một trang có thể có nhiều form cùng tên ô (sản phẩm và phối màu)
  const id = useId()
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ')
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isPassword && shown ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={isPassword ? `${FIELD_CLASS} pr-16` : FIELD_CLASS}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-neutral-500 hover:text-ink"
          >
            {shown ? 'Ẩn' : 'Hiện'}
            <span className="sr-only"> mật khẩu</span>
          </button>
        )}
      </div>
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
