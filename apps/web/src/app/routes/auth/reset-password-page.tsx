import type { FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { TextField } from '@/components/forms/text-field.tsx'
import { AuthFormShell, resetPassword } from '@/features/auth/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { AuthResult } from './auth-result.tsx'

/** Trang mở từ link trong email: `/dat-lai-mat-khau#<token>`. */
export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1).trim()
  return <EmailAction key={token} token={token} />
}
function EmailAction({ token }: { token: string }) {
  const form = useFormSubmit(resetPassword)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const newPassword = String(new FormData(event.currentTarget).get('newPassword') ?? '')
    void form.submit({ token, newPassword })
  }
  const location = useLocation()
  if (form.saved)
    return <Navigate replace to={location.pathname} state={{ completed: location.pathname }} />
  if (!token && location.state?.completed === location.pathname)
    return (
      <AuthResult
        title="Đã đổi mật khẩu"
        description="Bạn có thể đăng nhập bằng mật khẩu mới."
        to="/dang-nhap"
        action="Đăng nhập"
      />
    )
  if (!token || form.errors.fields['token'])
    return (
      <AuthResult
        invalid
        title="Liên kết không còn hiệu lực"
        description="Hãy yêu cầu liên kết mới để đặt lại mật khẩu."
        to="/quen-mat-khau"
        action="Yêu cầu liên kết mới"
      />
    )
  return (
    <AuthFormShell
      title="Đặt lại mật khẩu"
      heading="Đặt lại mật khẩu"
      intro="Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên các thiết bị."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={submit}
      submitLabel="Đặt mật khẩu mới"
      isPending={form.saving}
      footer={
        <Link to="/quen-mat-khau" className="font-medium text-ink underline">
          Yêu cầu liên kết mới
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
    </AuthFormShell>
  )
}
