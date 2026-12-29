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
import { RegisterForm } from './register-form.tsx'

function loginIntro(next: string) {
  if (next.startsWith('/admin')) return 'Đăng nhập bằng tài khoản quản trị để tiếp tục.'
  if (next.startsWith('/thanh-toan') || next.startsWith('/gio-hang'))
    return 'Giỏ hàng bạn đã chọn vẫn được giữ sau khi đăng nhập.'
  if (next.startsWith('/tai-khoan/yeu-thich')) return 'Đăng nhập để xem sản phẩm yêu thích.'
  return 'Sử dụng email đã đăng ký với Stride.'
}

export function LoginPage() {
  const { user } = useSession()
  const form = useAuthForm(login, readLogin)
  const logoutFailed = useLogoutFailed()
  if (user !== null) return <Navigate to={form.next} state={form.intent} replace />
  // Đang thanh toán: khách mới tạo tài khoản ngay ở đây, khỏi sang trang khác
  const checkingOut = form.next.startsWith('/thanh-toan')

  const loginForm = (
    <AuthFormShell
      title="Đăng nhập"
      heading="Đăng nhập"
      intro={
        form.intent ? 'Đăng nhập để thêm sản phẩm vào danh sách yêu thích.' : loginIntro(form.next)
      }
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
      footer={checkingOut ? undefined : <SignUpLink next={form.next} intent={form.intent} />}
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
  return (
    <>
      {loginForm}
      {checkingOut && <RegisterForm asSection />}
    </>
  )
}

function SignUpLink({ next, intent }: { next: string; intent: unknown }) {
  return (
    <>
      Chưa có tài khoản?{' '}
      <Link state={intent} to={registerPath(next)} className="font-medium text-ink underline">
        Tạo tài khoản
      </Link>
    </>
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
