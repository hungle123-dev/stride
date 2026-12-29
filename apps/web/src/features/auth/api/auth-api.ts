import {
  apiRequest,
  refreshSession,
  setSession,
  type SessionResponse,
  type SessionUser,
} from '@/lib/api-client.ts'

export interface LoginInput {
  email: string
  password: string
  /** FR-AUTH-16: chỉ tài khoản đã bật xác thực hai lớp mới cần */
  code?: string
}

export interface RegisterInput extends LoginInput {
  fullName: string
}

export async function login(input: LoginInput): Promise<SessionUser> {
  const session = await apiRequest<SessionResponse>('/auth/login', { method: 'POST', body: input })
  setSession(session)
  return session.user
}

export async function register(input: RegisterInput): Promise<SessionUser> {
  const session = await apiRequest<SessionResponse>('/auth/register', {
    method: 'POST',
    body: input,
  })
  setSession(session)
  return session.user
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

/** Đổi mật khẩu (FR-AUTH-09): các phiên khác bị thu hồi, máy này nhận phiên mới. */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  setSession(await apiRequest<SessionResponse>('/me/password', { method: 'POST', body: input }))
}

/** Luôn thành công dù email có tài khoản hay không (FR-AUTH-11). */
export function forgotPassword(email: string): Promise<void> {
  return apiRequest<void>('/auth/forgot-password', { method: 'POST', body: { email } })
}

/** Đặt mật khẩu mới bằng token trong link; mọi phiên bị thu hồi nên xoá phiên trên máy này. */
export async function resetPassword(input: { token: string; newPassword: string }): Promise<void> {
  await apiRequest<void>('/auth/reset-password', { method: 'POST', body: input })
  setSession(null)
}

/** Xác minh bằng token trong link (FR-AUTH-12), rồi lấy lại người dùng để hết lời nhắc. */
export async function verifyEmail(token: string): Promise<void> {
  await apiRequest<void>('/auth/verify-email', { method: 'POST', body: { token } })
  // Đã xác minh xong: lấy lại phiên lỗi (hay chưa đăng nhập) cũng không báo lỗi cho khách
  await refreshSession().catch(() => null)
}

export function resendVerification(): Promise<void> {
  return apiRequest<void>('/me/email-verification', { method: 'POST' })
}

export interface ChangeEmailInput {
  email: string
  currentPassword: string
}

/** Sửa email gõ nhầm khi chưa xác minh (FR-AUTH-13). */
export function changeEmail(input: ChangeEmailInput): Promise<SessionUser> {
  return apiRequest<SessionUser>('/me/email', { method: 'POST', body: input })
}

/** Xoá tài khoản (FR-AUTH-15): phiên trên máy này hết theo. */
export async function deleteAccount(currentPassword: string): Promise<void> {
  await apiRequest<void>('/me/deletion', { method: 'POST', body: { currentPassword } })
  setSession(null)
}

/** Đổi họ tên (FR-AUTH-08). */
export function updateName(fullName: string): Promise<SessionUser> {
  return apiRequest<SessionUser>('/me', { method: 'PATCH', body: { fullName } })
}

/** Xoá phiên trên máy kể cả khi gọi server lỗi: người dùng bấm đăng xuất thì phải thấy đã ra. */
export async function logout(): Promise<void> {
  try {
    await apiRequest<void>('/auth/logout', { method: 'POST' })
  } finally {
    setSession(null)
  }
}
