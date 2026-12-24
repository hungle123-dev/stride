import { config } from '../../../config.ts'
import { fieldError } from '../../../shared/infra/app-error.ts'
import { hashToken, newRefreshToken } from '../../../shared/infra/tokens.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { hashPassword } from '../infra/password.ts'
import {
  claimPasswordReset,
  findUnsentPasswordResets,
  findUsableResetUserId,
  insertPasswordReset,
  releasePasswordReset,
  useUserPasswordResets,
} from '../repositories/password-reset.repository.ts'
import { revokeUserTokens } from '../repositories/refresh-token.repository.ts'
import { findUserByEmail, updateUserPassword } from '../repositories/user.repository.ts'
import { guardPasswordAttempt } from './auth.service.ts'

const RESET_TTL_MS = 30 * 60_000

export interface PasswordResetMail {
  to: string
  fullName: string
  link: string
  requestId: string
}

export type SendPasswordReset = (mail: PasswordResetMail) => Promise<void>

/**
 * FR-AUTH-11: chỉ ghi yêu cầu, worker gửi email. Email lạ thì không làm gì và trả lời y hệt.
 * Giới hạn theo email (không kèm IP) để không ai dội thư vào hộp của người khác.
 */
export async function requestPasswordReset(email: string, now: Date): Promise<void> {
  await guardPasswordAttempt(`forgot:${email.toLowerCase()}`, now)
  const user = await findUserByEmail(email)
  if (user === null) return
  await insertPasswordReset({ userId: user.id, expiresAt: new Date(now.getTime() + RESET_TTL_MS) })
}

/** Gửi các yêu cầu đang chờ; một email lỗi thì yêu cầu đó ở lại, các yêu cầu khác vẫn đi. */
export async function deliverPasswordResets(now: Date, send: SendPasswordReset): Promise<number> {
  let sent = 0
  const failures: unknown[] = []
  for (const { id, user } of await findUnsentPasswordResets(now)) {
    const token = newRefreshToken()
    if (!(await claimPasswordReset({ id, tokenHash: hashToken(token), at: now }))) continue
    // Token nằm sau dấu #: trình duyệt không gửi phần này lên server, nên không lọt vào log
    const link = `${new URL('/dat-lai-mat-khau', config.WEB_ORIGIN).href}#${token}`
    try {
      await send({ to: user.email, fullName: user.fullName, link, requestId: id })
      sent++
    } catch (error) {
      await releasePasswordReset(id)
      failures.push(error)
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, 'password reset email failed')
  return sent
}

export async function resetPassword(
  { token, newPassword }: { token: string; newPassword: string },
  now: Date,
): Promise<void> {
  const tokenHash = hashToken(token)
  const invalid = () => fieldError('token', 'Link đã hết hạn hoặc đã được dùng')
  const userId = await findUsableResetUserId(tokenHash, now)
  if (userId === null) throw invalid()
  const passwordHash = await hashPassword(newPassword)
  await withUserLock(userId, async (tx) => {
    // Kiểm lại dưới khoá: hai request cùng một link thì chỉ một bên đổi được
    if ((await findUsableResetUserId(tokenHash, now, tx)) === null) throw invalid()
    await useUserPasswordResets(userId, now, tx)
    await updateUserPassword(userId, passwordHash, tx)
    await revokeUserTokens({ userId }, now, tx)
  })
}
