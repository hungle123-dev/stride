import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { useChangeEmail } from '../api/use-session.ts'

/** Sửa địa chỉ gõ nhầm lúc đăng ký (FR-AUTH-13). */
export function ChangeEmailForm() {
  const change = useChangeEmail()
  const form = useFormSubmit(change.mutateAsync)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const element = event.currentTarget
    const data = new FormData(element)
    const input = {
      email: readText(data, 'email').trim(),
      currentPassword: readText(data, 'currentPassword'),
    }
    if (await form.submit(input)) element.reset()
  }
  return (
    <form ref={form.formRef} onSubmit={submit} className="max-w-md space-y-3" noValidate>
      <FormAlert message={form.errors.form} />
      <TextField
        name="email"
        label="Email đúng"
        type="email"
        autoComplete="email"
        error={form.errors.fields['email']}
      />
      <TextField
        name="currentPassword"
        label="Mật khẩu"
        type="password"
        autoComplete="current-password"
        error={form.errors.fields['currentPassword']}
      />
      <Button type="submit" disabled={form.saving}>
        Đổi email
      </Button>
      {form.saved && <p role="status">Đã đổi email và gửi lại liên kết xác minh.</p>}
    </form>
  )
}
