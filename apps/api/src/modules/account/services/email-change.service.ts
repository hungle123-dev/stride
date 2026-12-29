import { AppError, fieldError } from '../../../shared/infra/app-error.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { clearAttempts, guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { uniqueConflict } from '../../../shared/services/unique-conflict.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import type { ChangeEmailInput } from '../http/auth.schema.ts'
import { verifyPassword } from '../infra/password.ts'
import { toPublicUser, type PublicUser } from '../models/user.ts'
import { consumeUserEmailTokens } from '../repositories/email-token.repository.ts'
import { findUserById, updateUserEmail, type UserRow } from '../repositories/user.repository.ts'
import { EMAIL_TAKEN } from './auth.service.ts'
import { queueEmailVerification } from './email-verification.service.ts'

function assertUnverified(user: UserRow | null): asserts user is UserRow {
  if (user !== null && user.emailVerifiedAt === null) return
  throw new AppError('FORBIDDEN', { detail: 'Email đã xác minh thì không đổi được.' })
}

/**
 * FR-AUTH-13: đổi email khi chưa xác minh. Hỏi mật khẩu vì ai cầm được máy đang đăng nhập mà đổi
 * được email là chiếm được tài khoản. Link đã gửi tới địa chỉ cũ hết tác dụng, kể cả link đặt lại.
 */
export async function changeEmail(
  userId: string,
  { email, currentPassword }: ChangeEmailInput,
  now: Date,
): Promise<PublicUser> {
  // Chung bộ đếm với đổi mật khẩu: cả hai đều là chỗ dò mật khẩu hiện tại
  const attemptKey = `password:${userId}`
  await guardAttempt(attemptKey, now)
  const user = await findUserById(userId)
  assertUnverified(user)
  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    throw fieldError('currentPassword', 'Mật khẩu hiện tại không đúng')
  }
  const change = async (tx: Db) => {
    // Có thể vừa được xác minh ở tab khác
    assertUnverified(await findUserById(userId, tx))
    const updated = await updateUserEmail(userId, email, tx)
    await consumeUserEmailTokens({ userId, purpose: 'VERIFY_EMAIL' }, now, tx)
    await consumeUserEmailTokens({ userId, purpose: 'RESET_PASSWORD' }, now, tx)
    await queueEmailVerification(userId, now, tx)
    return toPublicUser(updated)
  }
  const changed = await uniqueConflict(() => withUserLock(userId, change), { email: EMAIL_TAKEN })
  await clearAttempts(attemptKey)
  return changed
}
