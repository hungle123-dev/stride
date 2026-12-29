import { AppError } from '../../../shared/infra/app-error.ts'
import type { Role } from '../../../shared/models/role.ts'
import { toPublicUser, type PublicUser } from '../models/user.ts'
import { findUserById, updateUserName, type UserRow } from '../repositories/user.repository.ts'

/**
 * Access token còn hạn tới 15 phút sau khi tài khoản bị xoá, nên vẫn phải tra database;
 * không còn thì coi như chưa đăng nhập.
 */
function existingUser(user: UserRow | null): PublicUser {
  if (user === null) {
    throw new AppError('UNAUTHENTICATED', { detail: 'Tài khoản không còn tồn tại.' })
  }
  return toPublicUser(user)
}

/** Người dùng đang đăng nhập. */
export async function getCurrentUser(userId: string): Promise<PublicUser> {
  return existingUser(await findUserById(userId))
}

/** FR-AUTH-08: đổi họ tên của chính mình. */
export async function renameCurrentUser(userId: string, fullName: string): Promise<PublicUser> {
  return existingUser(await updateUserName(userId, fullName))
}

/** Người nhận thư về tài khoản; null khi tài khoản không còn. */
export async function findMailRecipient(userId: string) {
  const user = await findUserById(userId)
  return user && { to: user.email, fullName: user.fullName }
}

/**
 * FR-ADM-12: vai trò hiện tại trong database, không phải vai trò ghi trong token lúc đăng nhập.
 * Tài khoản đã khoá hay không còn thì không có vai trò nào.
 */
export async function findCurrentRole(userId: string): Promise<Role | undefined> {
  const user = await findUserById(userId)
  return user?.lockedAt === null ? user.role : undefined
}
