import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { deleteAccount } from '../api/auth-api.ts'

/** Xoá tài khoản (FR-AUTH-15). Xong thì không còn phiên, trang tự đưa về đăng nhập. */
export function DeleteAccountForm() {
  const form = useFormSubmit(deleteAccount)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await form.submit(readText(new FormData(event.currentTarget), 'currentPassword'))
  }
  return (
    <form ref={form.formRef} onSubmit={submit} className="max-w-md space-y-3" noValidate>
      <p className="text-sm">
        Địa chỉ, giỏ hàng và yêu thích bị xoá, không lấy lại được. Đơn đã mua cửa hàng vẫn giữ để
        đối chiếu.
      </p>
      <FormAlert message={form.errors.form} />
      <TextField
        name="currentPassword"
        label="Mật khẩu"
        type="password"
        autoComplete="current-password"
        error={form.errors.fields['currentPassword']}
      />
      <Button type="submit" variant="secondary" disabled={form.saving}>
        Xoá tài khoản của tôi
      </Button>
    </form>
  )
}
