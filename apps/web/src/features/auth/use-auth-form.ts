import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { SessionUser } from '../../shared/api-client.ts'
import { formErrorsFrom, NO_ERRORS, type FormErrors } from '../../shared/form-errors.ts'
import { safeNextPath } from '../../shared/safe-redirect.ts'
import { sessionKeys } from './use-session.ts'

/**
 * Phần chung của form đăng nhập và đăng ký: kiểm tra trước ở trình duyệt, gửi, đổi lỗi API
 * thành lỗi từng ô, đưa focus tới ô lỗi đầu tiên, xong thì quay lại trang `?tiep=`.
 */
export function useAuthForm<T>(
  action: (input: T) => Promise<SessionUser>,
  read: (data: FormData) => { input: T; errors: FormErrors['fields'] },
) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('tiep'))
  const queryClient = useQueryClient()
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)

  const mutation = useMutation({
    mutationFn: action,
    onSuccess: (user) => {
      queryClient.setQueryData(sessionKeys.all, user)
      void navigate(next, { replace: true })
    },
    onError: (error) => setErrors(formErrorsFrom(error)),
  })

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus()
  }, [errors])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { input, errors: fields } = read(new FormData(event.currentTarget))
    if (Object.keys(fields).length > 0) return setErrors({ fields })
    setErrors(NO_ERRORS)
    mutation.mutate(input)
  }

  return { formRef, errors, onSubmit, isPending: mutation.isPending, next }
}

export const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()
