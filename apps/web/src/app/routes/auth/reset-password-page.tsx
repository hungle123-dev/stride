import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { TextField } from '@/components/forms/text-field.tsx'
import { AuthFormShell, resetPassword } from '@/features/auth/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'

/** Trang mở từ link trong email: `/dat-lai-mat-khau#<token>`. */
export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1)
  const form = useFormSubmit(resetPassword)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const newPassword = String(new FormData(event.currentTarget).get('newPassword') ?? '')
    void form.submit({ token, newPassword })
  }
  return (
    <AuthFormShell
      title="Đặt lại mật khẩu"
      heading="Đặt lại mật khẩu"
      intro="Đặt xong, mọi thiết bị đang đăng nhập sẽ bị đăng xuất."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={submit}
      submitLabel="Đặt mật khẩu mới"
      isPending={form.saving}
      footer={
        <Link to="/quen-mat-khau" className="font-medium text-ink underline">
          Xin link khác
        </Link>
      }
    >
      <TextField
        name="newPassword"
        label="Mật khẩu mới"
        type="password"
        autoComplete="new-password"
        hint="8–72 ký tự, tránh mật khẩu phổ biến."
        error={form.errors.fields['newPassword']}
      />
      {form.saved && (
        <p role="status">
          Đã đổi mật khẩu.{' '}
          <Link to="/dang-nhap" className="font-medium underline">
            Đăng nhập
          </Link>
        </p>
      )}
    </AuthFormShell>
  )
}
