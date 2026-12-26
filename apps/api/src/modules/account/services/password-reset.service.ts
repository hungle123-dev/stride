import { fieldError } from '../../../shared/infra/app-error.ts'
import { hashToken } from '../../../shared/infra/tokens.ts'
import { countAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { hashPassword } from '../infra/password.ts'
import {
  findUsableTokenUserId,
  useUserEmailTokens,
} from '../repositories/email-token.repository.ts'
import { revokeUserTokens } from '../repositories/refresh-token.repository.ts'
import {
  findUserByEmail,
  findUserById,
  markEmailVerified,
  updateUserPassword,
} from '../repositories/user.repository.ts'
import { clearLoginAttempts } from './auth.service.ts'
import { requestEmailLink } from './email-link.service.ts'

const RESET_TTL_MS = 30 * 60_000
const purpose = 'RESET_PASSWORD'

/**
 * FR-AUTH-11: chỉ ghi yêu cầu, worker gửi email. Email lạ thì không làm gì và trả lời y hệt.
 * Giới hạn theo email (không kèm IP) để không ai dội thư vào hộp của người khác; quá giới hạn
 * thì im lặng, để người khác không làm chủ email thấy lỗi.
 */
export async function requestPasswordReset(email: string, now: Date): Promise<void> {
  if ((await countAttempt(`forgot:${email.toLowerCase()}`, now)) !== null) return
  const user = await findUserByEmail(email)
  if (user === null) return
  const expiresAt = new Date(now.getTime() + RESET_TTL_MS)
  await requestEmailLink({ userId: user.id, purpose, expiresAt })
}

export async function resetPassword(
  { token, newPassword }: { token: string; newPassword: string },
  now: Date,
): Promise<void> {
  const usable = { tokenHash: hashToken(token), purpose } as const
  const invalid = () => fieldError('token', 'Link đã hết hạn hoặc đã được dùng')
  const userId = await findUsableTokenUserId(usable, now)
  if (userId === null) throw invalid()
  const passwordHash = await hashPassword(newPassword)
  await withUserLock(userId, async (tx) => {
    // Kiểm lại dưới khoá: hai request cùng một link thì chỉ một bên đổi được
    if ((await findUsableTokenUserId(usable, now, tx)) === null) throw invalid()
    await useUserEmailTokens({ userId, purpose }, now, tx)
    await updateUserPassword(userId, passwordHash, tx)
    // FR-AUTH-12: mở được link trong hộp thư thì email đúng là của họ
    await markEmailVerified(userId, now, tx)
    await revokeUserTokens({ userId }, now, tx)
  })
  const user = await findUserById(userId)
  if (user !== null) await clearLoginAttempts(user.email)
}
