import { Link, Navigate } from 'react-router'
import { TextField } from '@/components/forms/text-field.tsx'
import {
  AuthFormShell,
  login,
  registerPath,
  useAuthForm,
  useLogoutFailed,
  useSession,
  type LoginInput,
} from '@/features/auth/index.ts'
import { readText } from '@/utils/form-data.ts'

export function LoginPage() {
  const { user } = useSession()
  const form = useAuthForm(login, readLogin)
  const logoutFailed = useLogoutFailed()
  if (user !== null) return <Navigate to={form.next} replace />

  return (
    <AuthFormShell
      title="Đăng nhập"
      heading="Đăng nhập"
      intro="Giỏ hàng bạn đã chọn vẫn được giữ sau khi đăng nhập."
      formRef={form.formRef}
      formError={
        form.errors.form ??
        (logoutFailed
          ? 'Máy chủ chưa nhận lệnh đăng xuất: tải lại trang có thể vào lại phiên cũ. Hãy đăng nhập rồi đăng xuất lại.'
          : undefined)
      }
      onSubmit={form.onSubmit}
      submitLabel="Đăng nhập"
      isPending={form.isPending}
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link to={registerPath(form.next)} className="font-medium text-ink underline">
            Tham gia Stride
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
      <Link to="/quen-mat-khau" className="block text-sm underline">
        Quên mật khẩu?
      </Link>
    </AuthFormShell>
  )
}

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
