import { apiRequest, setSession, type SessionResponse, type SessionUser } from '@/lib/api-client.ts'

export interface LoginInput {
  email: string
  password: string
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
