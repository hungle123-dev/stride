import type { FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { AuthFormShell, useSession, verifyEmail } from '@/features/auth/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { AuthResult } from './auth-result.tsx'

/**
 * Trang mở từ link trong email: `/xac-minh-email#<token>`. Phải bấm nút: phần mềm quét thư mở
 * sẵn link sẽ không làm mất lượt dùng.
 */
export function VerifyEmailPage() {
  const token = useLocation().hash.slice(1).trim()
  return <EmailAction key={token} token={token} />
}
function EmailAction({ token }: { token: string }) {
  const form = useFormSubmit(verifyEmail)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void form.submit(token)
  }
  const { user } = useSession()
  const to = user ? '/tai-khoan' : '/dang-nhap'
  const action = user ? 'Về tài khoản' : 'Đăng nhập'
  const location = useLocation()
  if (form.saved)
    return <Navigate replace to={location.pathname} state={{ completed: location.pathname }} />
  if (!token && location.state?.completed === location.pathname)
    return (
      <AuthResult
        title="Email đã được xác minh"
        description="Bạn đã xác nhận địa chỉ email thành công."
        to={to}
        action={action}
      />
    )
  if (!token || form.errors.fields['token'])
    return (
      <AuthResult
        invalid
        title="Liên kết không còn hiệu lực"
        description="Mở tài khoản để kiểm tra email và yêu cầu gửi lại nếu cần."
        to={to}
        action={action}
      />
    )
  return (
    <AuthFormShell
      title="Xác minh email"
      heading="Xác minh email"
      intro="Xác nhận địa chỉ email cho tài khoản Stride của bạn."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={submit}
      submitLabel="Xác minh"
      isPending={form.saving}
      footer={
        <Link to={to} className="font-medium text-ink underline">
          {action}
        </Link>
      }
    ></AuthFormShell>
  )
}
