import { useEffect, useRef } from 'react'
import type { FormErrors } from '@/utils/form-errors.ts'

/**
 * Mỗi lần có lỗi mới, đưa focus tới ô lỗi đầu tiên hoặc câu lỗi chung, để người dùng bàn phím
 * và trình đọc màn hình biết ngay phải sửa gì. Trả ref để gắn vào `<form>`.
 */
export function useFocusFirstError(errors: FormErrors) {
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus()
  }, [errors])
  return formRef
}
