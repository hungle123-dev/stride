import { fieldError } from '../../../shared/infra/app-error.ts'
import { hashToken } from '../../../shared/infra/tokens.ts'
import { DAY_MS } from '../../../shared/models/vietnam-day.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { findVerifiedByUsedToken } from '../repositories/email-token.repository.ts'
import { findUserById, markEmailVerified } from '../repositories/user.repository.ts'
import { consumeEmailToken, requestEmailLink } from './email-link.service.ts'

const VERIFY_TTL_MS = DAY_MS
const purpose = 'VERIFY_EMAIL'

/** FR-AUTH-12: ghi yêu cầu gửi link xác minh, worker gửi email. */
export async function queueEmailVerification(userId: string, now: Date, db?: Db): Promise<void> {
  const expiresAt = new Date(now.getTime() + VERIFY_TTL_MS)
  await requestEmailLink({ userId, purpose, expiresAt }, db)
}

/** Gửi lại link cho người đang đăng nhập; đã xác minh rồi thì thôi. */
export async function resendEmailVerification(userId: string, now: Date): Promise<void> {
  await guardAttempt('verifyEmail', userId, now)
  const user = await findUserById(userId)
  if (user === null || user.emailVerifiedAt !== null) return
  await queueEmailVerification(userId, now)
}

/** Không cần đăng nhập: link có thể được mở trên máy khác. */
export async function verifyEmail(token: string, now: Date): Promise<void> {
  const tokenHash = hashToken(token)
  const verify = (userId: string, tx: Db) => markEmailVerified(userId, now, tx)
  if (await consumeEmailToken({ tokenHash, purpose }, now, verify)) return
  if (await findVerifiedByUsedToken(tokenHash)) return
  throw fieldError('token', 'Link đã hết hạn hoặc đã được dùng')
}
