import { Link, Navigate } from 'react-router'
import { TextField } from '@/components/forms/text-field.tsx'
import {
  AuthFormShell,
  loginPath,
  register,
  useAuthForm,
  useSession,
  type RegisterInput,
} from '@/features/auth/index.ts'
import { readText } from '@/utils/form-data.ts'

export function RegisterPage() {
  const { user } = useSession()
  const form = useAuthForm(register, readRegister)
  if (user !== null) return <Navigate to={form.next} state={form.intent} replace />

  const emailError = form.errors.fields['email']
  return (
    <AuthFormShell
      title="Tạo tài khoản"
      heading="Tạo tài khoản"
      intro="Lưu địa chỉ, theo dõi đơn, giữ danh sách yêu thích và đánh giá sản phẩm đã mua."
      formRef={form.formRef}
      formError={form.errors.form}
      onSubmit={form.onSubmit}
      submitLabel="Tạo tài khoản"
      isPending={form.isPending}
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link
            state={form.intent}
            to={loginPath(form.next)}
            className="font-medium text-ink underline"
          >
            Đăng nhập
          </Link>
        </>
      }
    >
      <TextField
        name="fullName"
        label="Họ và tên"
        autoComplete="name"
        error={form.errors.fields['fullName']}
      />
      <TextField name="email" label="Email" type="email" autoComplete="email" error={emailError} />
      <TextField
        name="password"
        label="Mật khẩu"
        type="password"
        autoComplete="new-password"
        hint="8–72 ký tự, tránh mật khẩu phổ biến."
        error={form.errors.fields['password']}
      />
    </AuthFormShell>
  )
}

/** Kiểm tra trước những gì chắc chắn sai; danh sách mật khẩu phổ biến chỉ server kiểm. */
function readRegister(data: FormData) {
  const input: RegisterInput = {
    fullName: readText(data, 'fullName'),
    email: readText(data, 'email'),
    password: String(data.get('password') ?? ''),
  }
  const errors: Record<string, string> = {}
  if (input.fullName === '') errors['fullName'] = 'Nhập họ tên.'
  if (!/^\S+@\S+\.\S+$/.test(input.email)) errors['email'] = 'Nhập email hợp lệ.'
  if (input.password.length < 8) errors['password'] = 'Mật khẩu cần ít nhất 8 ký tự.'
  return { input, errors }
}
