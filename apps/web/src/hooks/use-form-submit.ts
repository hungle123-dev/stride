import { useEffect, useState } from 'react'
import { formErrorsFrom, NO_ERRORS, type FormErrors } from '@/utils/form-errors.ts'
import { useFocusFirstError } from './use-focus-first-error.ts'

/**
 * Gửi form qua `onSave` do trang truyền vào: giữ trạng thái đang lưu, đã lưu, và đổi lỗi API
 * thành lỗi từng ô (05-api mục 3). Lỗi kiểm ở trình duyệt thì gọi `setErrors` trước khi gửi.
 */
export function useFormSubmit<T>(onSave: (input: T) => Promise<unknown>) {
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const formRef = useFocusFirstError(errors)

  // API báo lỗi ở ô mà form không vẽ lỗi thì đưa lên đầu form, nếu không bấm Lưu sẽ im lặng
  useEffect(() => {
    const messages = Object.values(errors.fields)
    if (errors.form !== undefined || messages.length === 0) return
    if (formRef.current?.querySelector('[aria-invalid="true"]')) return
    setErrors({ ...errors, form: messages.join('. ') })
  }, [errors, formRef])

  const submit = async (input: T) => {
    setSaving(true)
    setSaved(false)
    try {
      await onSave(input)
      setErrors(NO_ERRORS)
      setSaved(true)
      return true
    } catch (error) {
      setErrors(formErrorsFrom(error))
      return false
    } finally {
      setSaving(false)
    }
  }

  return { formRef, errors, setErrors, saving, saved, submit }
}
