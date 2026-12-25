import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { sessionKeys } from '@/features/auth/api/use-session.ts'
import { useFocusFirstError } from '@/hooks/use-focus-first-error.ts'
import type { SessionUser } from '@/lib/api-client.ts'
import { formErrorsFrom, NO_ERRORS, type FormErrors } from '@/utils/form-errors.ts'
import { safeNextPath } from '@/utils/safe-redirect.ts'

/**
 * Phần chung của form đăng nhập và đăng ký: kiểm tra trước ở trình duyệt, gửi, đổi lỗi API
 * thành lỗi từng ô, đưa focus tới ô lỗi đầu tiên, xong thì quay lại trang `?tiep=`.
 */
export function useAuthForm<T>(
  action: (input: T) => Promise<SessionUser>,
  read: (data: FormData) => { input: T; errors: FormErrors['fields'] },
) {
  const navigate = useNavigate()
  const state = useLocation().state as { favoriteSlug?: string } | null
  const intent =
    typeof state?.favoriteSlug === 'string' ? { favoriteSlug: state.favoriteSlug } : null
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('tiep'))
  const queryClient = useQueryClient()
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const formRef = useFocusFirstError(errors)

  const mutation = useMutation({
    mutationFn: action,
    onSuccess: (user) => {
      queryClient.setQueryData(sessionKeys.all, user)
      void navigate(next, { replace: true, state: intent })
    },
    onError: (error) => setErrors(formErrorsFrom(error)),
  })

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { input, errors: fields } = read(new FormData(event.currentTarget))
    if (Object.keys(fields).length > 0) return setErrors({ fields })
    setErrors(NO_ERRORS)
    mutation.mutate(input)
  }

  return { intent, formRef, errors, onSubmit, isPending: mutation.isPending, next }
}
