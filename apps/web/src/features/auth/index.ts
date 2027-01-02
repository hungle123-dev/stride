// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
export { AccountMenu } from './components/account-menu.tsx'
export { AccountNav } from './components/account-nav.tsx'
export { AuthFormShell } from './components/auth-form-shell.tsx'
export { ChangePasswordForm } from './components/change-password-form.tsx'
export { DeleteAccountForm } from './components/delete-account-form.tsx'
export { DeviceList } from './components/device-list.tsx'
export { RequireLogin } from './components/require-login.tsx'
export { TwoFactorSettings } from './components/two-factor-settings.tsx'
export { SessionSync } from './components/session-sync.tsx'
export { VerifyEmailNotice } from './components/verify-email-notice.tsx'
export {
  forgotPassword,
  login,
  register,
  resetPassword,
  verifyEmail,
  type LoginInput,
  type RegisterInput,
} from './api/auth-api.ts'
export { useCan, useLogout, useLogoutFailed, useSession, useUpdateName } from './api/use-session.ts'
export { useTwoFactor } from './api/two-factor-api.ts'
export { useAuthForm } from './hooks/use-auth-form.ts'
export { loginPath, registerPath, TWO_FACTOR_SETUP_PATH } from './utils/auth-links.ts'
