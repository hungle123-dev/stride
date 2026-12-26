import { fieldError } from '../../../shared/infra/app-error.ts'
import { hashToken } from '../../../shared/infra/tokens.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import {
  findUsableTokenUserId,
  findVerifiedByUsedToken,
  useUserEmailTokens,
} from '../repositories/email-token.repository.ts'
import { findUserById, markEmailVerified } from '../repositories/user.repository.ts'
import { requestEmailLink } from './email-link.service.ts'

const VERIFY_TTL_MS = 24 * 60 * 60_000
const purpose = 'VERIFY_EMAIL'

/** FR-AUTH-12: ghi yêu cầu gửi link xác minh, worker gửi email. */
export async function queueEmailVerification(userId: string, now: Date): Promise<void> {
  const expiresAt = new Date(now.getTime() + VERIFY_TTL_MS)
  await requestEmailLink({ userId, purpose, expiresAt })
}

/** Gửi lại link cho người đang đăng nhập; đã xác minh rồi thì thôi. */
export async function resendEmailVerification(userId: string, now: Date): Promise<void> {
  await guardAttempt(`verify:${userId}`, now)
  const user = await findUserById(userId)
  if (user === null || user.emailVerifiedAt !== null) return
  await queueEmailVerification(userId, now)
}

/** Không cần đăng nhập: link có thể được mở trên máy khác. */
export async function verifyEmail(token: string, now: Date): Promise<void> {
  const usable = { tokenHash: hashToken(token), purpose } as const
  const invalid = () => fieldError('token', 'Link đã hết hạn hoặc đã được dùng')
  const userId = await findUsableTokenUserId(usable, now)
  if (userId === null) {
    if (await findVerifiedByUsedToken(usable.tokenHash)) return
    throw invalid()
  }
  await withUserLock(userId, async (tx) => {
    if ((await findUsableTokenUserId(usable, now, tx)) === null) throw invalid()
    await useUserEmailTokens({ userId, purpose }, now, tx)
    await markEmailVerified(userId, now, tx)
  })
}
