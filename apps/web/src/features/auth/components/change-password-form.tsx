import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { changePassword, type ChangePasswordInput } from '../api/auth-api.ts'

export function ChangePasswordForm() {
  const form = useFormSubmit(changePassword)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const element = event.currentTarget
    const data = new FormData(element)
    const input: ChangePasswordInput = {
      currentPassword: String(data.get('currentPassword') ?? ''),
      newPassword: String(data.get('newPassword') ?? ''),
    }
    if (await form.submit(input)) element.reset()
  }
  return (
    <form ref={form.formRef} onSubmit={submit} className="max-w-md space-y-3" noValidate>
      <FormAlert message={form.errors.form} />
      <TextField
        name="currentPassword"
        label="Mật khẩu hiện tại"
        type="password"
        autoComplete="current-password"
        error={form.errors.fields['currentPassword']}
      />
      <TextField
        name="newPassword"
        label="Mật khẩu mới"
        type="password"
        autoComplete="new-password"
        hint="8–72 ký tự, tránh mật khẩu phổ biến."
        error={form.errors.fields['newPassword']}
      />
      <Button type="submit" disabled={form.saving}>
        Đổi mật khẩu
      </Button>
      {form.saved && <p role="status">Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.</p>}
    </form>
  )
}
