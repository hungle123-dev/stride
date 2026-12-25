import type { Role } from '../../../shared/models/role.ts'

/** Người dùng như API trả về: không có chuỗi băm mật khẩu. */
export interface PublicUser {
  id: string
  email: string
  fullName: string
  role: Role
  emailVerified: boolean
}

export const toPublicUser = ({
  id,
  email,
  fullName,
  role,
  emailVerifiedAt,
}: Omit<PublicUser, 'emailVerified'> & { emailVerifiedAt: Date | null }): PublicUser => ({
  id,
  email,
  fullName,
  role,
  emailVerified: emailVerifiedAt !== null,
})
