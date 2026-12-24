// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
export { AccountMenu } from './components/account-menu.tsx'
export { AccountNav } from './components/account-nav.tsx'
export { AuthFormShell } from './components/auth-form-shell.tsx'
export { RequireLogin } from './components/require-login.tsx'
export { login, register, type LoginInput, type RegisterInput } from './api/auth-api.ts'
export { useLogout, useSession, useSessionSync } from './api/use-session.ts'
export { useAuthForm } from './hooks/use-auth-form.ts'
export { loginPath, registerPath } from './utils/auth-links.ts'
