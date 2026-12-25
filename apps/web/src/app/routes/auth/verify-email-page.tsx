import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { AuthFormShell, verifyEmail } from '@/features/auth/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'

/**
 * Trang mở từ link trong email: `/xac-minh-email#<token>`. Phải bấm nút: phần mềm quét thư mở
 * sẵn link sẽ không làm mất lượt dùng.
 */
export function VerifyEmailPage() {
  const token = useLocation().hash.slice(1)
  const form = useFormSubmit(verifyEmail)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void form.submit(token)
  }
  return (
    <AuthFormShell
      title="Xác minh email"
      heading="Xác minh email"
      intro="Bấm nút dưới đây để xác nhận địa chỉ này là của bạn."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={submit}
      submitLabel="Xác minh"
      isPending={form.saving}
      footer={
        <Link to="/tai-khoan" className="font-medium text-ink underline">
          Về tài khoản
        </Link>
      }
    >
      {form.saved && <p role="status">Email đã được xác minh.</p>}
    </AuthFormShell>
  )
}
