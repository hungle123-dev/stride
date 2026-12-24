import { Link, Navigate } from 'react-router'
import { TextField } from '@/components/ui/text-field.tsx'
import {
  AuthFormShell,
  login,
  registerPath,
  useAuthForm,
  useSession,
  type LoginInput,
} from '@/features/auth/index.ts'
import { readText } from '@/utils/form-data.ts'

export function LoginPage() {
  const { user } = useSession()
  const form = useAuthForm(login, readLogin)
  if (user !== null) return <Navigate to={form.nextFor(user)} replace />

  return (
    <AuthFormShell
      title="Đăng nhập"
      {...greetingFor(form.asked)}
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={form.onSubmit}
      submitLabel="Đăng nhập"
      isPending={form.isPending}
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link to={registerPath(form.asked)} className="font-medium text-ink underline">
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
    </AuthFormShell>
  )
}

/** Tiêu đề theo việc khách đang làm dở, để hiểu vì sao phải đăng nhập lúc này. */
function greetingFor(asked: string): { heading: string; intro: string } {
  if (asked.startsWith('/thanh-toan')) {
    return {
      heading: 'Đăng nhập để đặt hàng',
      intro: 'Xong bước này bạn quay lại thanh toán ngay.',
    }
  }
  if (asked.startsWith('/tai-khoan/yeu-thich')) {
    return {
      heading: 'Đăng nhập để xem Yêu thích',
      intro: 'Sản phẩm đã lưu đi theo tài khoản của bạn.',
    }
  }
  return {
    heading: 'Đăng nhập',
    intro: 'Theo dõi đơn, lưu địa chỉ và giữ danh sách yêu thích.',
  }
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
