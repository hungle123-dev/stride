import { permissionsOf, type Permission, type Role } from '../../../shared/models/role.ts'

/** Người dùng như API trả về: không có chuỗi băm mật khẩu. */
export interface PublicUser {
  id: string
  email: string
  fullName: string
  role: Role
  emailVerified: boolean
  /** Việc người này được làm ở trang quản trị; rỗng với khách */
  permissions: Permission[]
}

export const toPublicUser = ({
  id,
  email,
  fullName,
  role,
  emailVerifiedAt,
}: Omit<PublicUser, 'emailVerified' | 'permissions'> & {
  emailVerifiedAt: Date | null
}): PublicUser => ({
  id,
  email,
  fullName,
  role,
  emailVerified: emailVerifiedAt !== null,
  permissions: permissionsOf(role),
})
