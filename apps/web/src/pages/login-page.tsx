import { Link, Navigate } from 'react-router'
import { login, type LoginInput } from '../api/auth.ts'
import { AuthFormShell } from '../components/account/auth-form-shell.tsx'
import { TextField } from '../components/ui/text-field.tsx'
import { text, useAuthForm } from '../hooks/use-auth-form.ts'
import { useSession } from '../hooks/use-session.ts'

function readLogin(data: FormData) {
  const input: LoginInput = {
    email: text(data, 'email'),
    password: String(data.get('password') ?? ''),
  }
  const errors: Record<string, string> = {}
  if (input.email === '') errors['email'] = 'Nhập email.'
  if (input.password === '') errors['password'] = 'Nhập mật khẩu.'
  return { input, errors }
}

export function LoginPage() {
  const { user } = useSession()
  const form = useAuthForm(login, readLogin)
  if (user !== null) return <Navigate to={form.next} replace />

  const tiep = `?tiep=${encodeURIComponent(form.next)}`
  return (
    <AuthFormShell
      title="Đăng nhập"
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={form.onSubmit}
      submitLabel="Đăng nhập"
      isPending={form.isPending}
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link to={`/dang-ky${tiep}`} className="font-medium underline">
            Đăng ký
          </Link>
        </>
      }
    >
      <TextField
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={form.errors.fields['email']}
      />
      <TextField
        name="password"
        label="Mật khẩu"
        type="password"
        autoComplete="current-password"
        error={form.errors.fields['password']}
      />
    </AuthFormShell>
  )
}
