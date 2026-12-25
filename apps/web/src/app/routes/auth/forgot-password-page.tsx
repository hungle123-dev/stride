import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { TextField } from '@/components/forms/text-field.tsx'
import { AuthFormShell, forgotPassword } from '@/features/auth/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { AuthResult } from './auth-result.tsx'

export function ForgotPasswordPage() {
  const form = useFormSubmit(forgotPassword)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const email = readText(new FormData(event.currentTarget), 'email')
    if (email === '') form.setErrors({ fields: { email: 'Nhập email.' } })
    else void form.submit(email)
  }
  if (form.saved)
    return (
      <AuthResult
        title="Kiểm tra email"
        description="Nếu email này có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu trong ít phút. Liên kết có hiệu lực trong 30 phút. Hãy kiểm tra cả thư rác."
        to="/dang-nhap"
        action="Quay lại đăng nhập"
      />
    )
  return (
    <AuthFormShell
      title="Quên mật khẩu"
      heading="Quên mật khẩu"
      intro="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={submit}
      submitLabel="Gửi liên kết đặt lại mật khẩu"
      isPending={form.saving}
      footer={
        <Link to="/dang-nhap" className="font-medium text-ink underline">
          Quay lại đăng nhập
        </Link>
      }
    >
      <TextField
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={form.errors.fields['email']}
      />
    </AuthFormShell>
  )
}
