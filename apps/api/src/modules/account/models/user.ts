import type { Role } from '../../../shared/models/role.ts'

/** Người dùng như API trả về: không có chuỗi băm mật khẩu. */
export interface PublicUser {
  id: string
  email: string
  fullName: string
  role: Role
}

export const toPublicUser = ({ id, email, fullName, role }: PublicUser): PublicUser => ({
  id,
  email,
  fullName,
  role,
})
