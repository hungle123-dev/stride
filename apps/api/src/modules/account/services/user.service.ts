import { AppError } from '../../../shared/infra/app-error.ts'
import { toPublicUser, type PublicUser } from '../models/user.ts'
import { findUserById } from '../repositories/user.repository.ts'

/**
 * Người dùng đang đăng nhập. Access token còn hạn tới 15 phút sau khi tài khoản bị xoá,
 * nên vẫn phải tra database; không còn thì coi như chưa đăng nhập.
 */
export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await findUserById(userId)
  if (user === null) {
    throw new AppError('UNAUTHENTICATED', { detail: 'Tài khoản không còn tồn tại.' })
  }
  return toPublicUser(user)
}
