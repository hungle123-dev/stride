import { fieldError } from '../../../shared/infra/app-error.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import type { ChangePasswordInput } from '../http/auth.schema.ts'
import { hashPassword, verifyPassword } from '../infra/password.ts'
import { deleteHits } from '../repositories/rate-limit.repository.ts'
import { revokeUserTokens } from '../repositories/refresh-token.repository.ts'
import { findUserById, updateUserPassword } from '../repositories/user.repository.ts'
import { guardPasswordAttempt } from './attempt-limit.service.ts'
import type { AuthRequest } from './auth.service.ts'
import { startSession, type Session } from './session.service.ts'

/**
 * FR-AUTH-09: đổi mật khẩu, thu hồi mọi phiên rồi mở phiên mới cho máy đang dùng. Sai mật khẩu
 * hiện tại là lỗi của ô nhập (400), không phải 401: 401 nghĩa là phiên đã hết.
 */
export async function changePassword({
  userId,
  input,
  client,
  now,
}: AuthRequest<ChangePasswordInput> & { userId: string }): Promise<Session> {
  const attemptKey = `password:${userId}`
  await guardPasswordAttempt(attemptKey, now)
  const user = await findUserById(userId)
  if (user === null || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw fieldError('currentPassword', 'Mật khẩu hiện tại không đúng')
  }
  const passwordHash = await hashPassword(input.newPassword)
  // Cùng khoá với lần xoay token (session.service), để token đang xoay dở không lọt qua
  await withUserLock(userId, async (tx) => {
    await updateUserPassword(userId, passwordHash, tx)
    await revokeUserTokens({ userId }, now, tx)
  })
  await deleteHits(attemptKey)
  return startSession({ user: { ...user, passwordHash }, client, now })
}
