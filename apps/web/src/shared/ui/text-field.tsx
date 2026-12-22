import { useId, type InputHTMLAttributes, type Ref } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  name: string
  label: string
  error?: string | undefined
  hint?: string
  ref?: Ref<HTMLInputElement>
}

/** Ô nhập có nhãn; lỗi và gợi ý gắn vào ô qua aria-describedby để trình đọc màn hình đọc kèm. */
export function TextField({ name, label, error, hint, ...input }: TextFieldProps) {
  // useId thay vì suy từ name: một trang có thể có nhiều form cùng tên ô (sản phẩm và phối màu)
  const id = useId()
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ')
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="block w-full rounded border border-neutral-300 px-3 py-2 aria-invalid:border-red-600"
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-neutral-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
