import { Link, Navigate } from 'react-router'
import { readText } from '../../shared/form-data.ts'
import { TextField } from '../../shared/ui/text-field.tsx'
import { login, type LoginInput } from './auth-api.ts'
import { AuthFormShell } from './auth-form-shell.tsx'
import { registerPath } from './auth-links.ts'
import { useAuthForm } from './use-auth-form.ts'
import { useSession } from './use-session.ts'

function readLogin(data: FormData) {
  const input: LoginInput = {
    email: readText(data, 'email'),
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
          <Link to={registerPath(form.next)} className="font-medium underline">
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
