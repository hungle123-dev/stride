import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { TextField } from '@/components/forms/text-field.tsx'
import { AuthFormShell, forgotPassword } from '@/features/auth/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'

export function ForgotPasswordPage() {
  const form = useFormSubmit(forgotPassword)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const email = readText(new FormData(event.currentTarget), 'email')
    if (email === '') form.setErrors({ fields: { email: 'Nhập email.' } })
    else void form.submit(email)
  }
  return (
    <AuthFormShell
      title="Quên mật khẩu"
      heading="Quên mật khẩu"
      intro="Nhập email đăng ký, chúng tôi gửi link đặt mật khẩu mới."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={submit}
      submitLabel="Gửi link"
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
      {form.saved && (
        <p role="status">
          Nếu email này có tài khoản, link đã được gửi. Link dùng được trong 30 phút; hãy xem cả thư
          rác.
        </p>
      )}
    </AuthFormShell>
  )
}
