import { fieldError } from '../../../shared/infra/app-error.ts'
import { passwordChanged } from '../../../shared/models/mail-event.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { clearAttempts, guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import type { ChangePasswordInput } from '../http/auth.schema.ts'
import { hashPassword, verifyPassword } from '../infra/password.ts'
import { consumeUserEmailTokens } from '../repositories/email-token.repository.ts'
import { revokeUserTokens } from '../repositories/refresh-token.repository.ts'
import { findUserById, updateUserPassword } from '../repositories/user.repository.ts'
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
  await guardAttempt(attemptKey, now)
  const user = await findUserById(userId)
  const wrongPassword = () => fieldError('currentPassword', 'Mật khẩu hiện tại không đúng')
  if (user === null || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw wrongPassword()
  }
  const passwordHash = await hashPassword(input.newPassword)
  // Cùng khoá với lần xoay token (session.service), để token đang xoay dở không lọt qua
  const session = await withUserLock(userId, async (db) => {
    const current = await findUserById(userId, db)
    if (current?.passwordHash !== user.passwordHash) throw wrongPassword()
    await updateUserPassword(userId, passwordHash, db)
    await revokeUserTokens({ userId }, now, db)
    await insertOutboxEvent(passwordChanged(userId), db)
    // Link đặt lại đã gửi trước đó không được đè mật khẩu vừa đổi
    await consumeUserEmailTokens({ userId, purpose: 'RESET_PASSWORD' }, now, db)
    return startSession({ user: { ...current, passwordHash }, client, now, db })
  })
  await clearAttempts(attemptKey)
  return session
}
