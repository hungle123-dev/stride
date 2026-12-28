import { config } from '../../../config.ts'
import { emailLinkToken, hashToken } from '../../../shared/infra/tokens.ts'
import type { MailEvent } from '../../../shared/models/mail-event.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction, type Db } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import {
  consumeUserEmailTokens,
  findPendingEmailToken,
  findUsableTokenUserId,
  insertEmailToken,
  updateEmailTokenHash,
  type EmailTokenPurpose,
} from '../repositories/email-token.repository.ts'

const LINK_PATHS: Record<EmailTokenPurpose, string> = {
  RESET_PASSWORD: '/dat-lai-mat-khau',
  VERIFY_EMAIL: '/xac-minh-email',
}

export interface EmailLink {
  purpose: EmailTokenPurpose
  to: string
  fullName: string
  link: string
}

/** Ghi yêu cầu gửi link cùng sự kiện outbox của nó (FR-AUTH-11, 12). */
export async function requestEmailLink(
  data: { userId: string; purpose: EmailTokenPurpose; expiresAt: Date },
  db?: Db,
): Promise<void> {
  const write = async (tx: Db) => {
    const tokenId = await insertEmailToken(data, tx)
    const event: MailEvent = { type: 'EMAIL_LINK_REQUESTED', payload: { tokenId } }
    await insertOutboxEvent(event, tx)
  }
  await (db === undefined ? runInTransaction(write) : write(db))
}

/**
 * Dùng link một lần: trong khoá khách, kiểm lại rồi đánh dấu mọi link cùng loại và làm `apply`.
 * false khi link sai, hết hạn hay đã dùng, kể cả bị request khác dùng ngay trước đó.
 */
export async function consumeEmailToken(
  usable: { tokenHash: string; purpose: EmailTokenPurpose },
  now: Date,
  apply: (userId: string, tx: Db) => Promise<void>,
): Promise<boolean> {
  const userId = await findUsableTokenUserId(usable, now)
  if (userId === null) return false
  return withUserLock(userId, async (tx) => {
    if ((await findUsableTokenUserId(usable, now, tx)) === null) return false
    await consumeUserEmailTokens({ userId, purpose: usable.purpose }, now, tx)
    await apply(userId, tx)
    return true
  })
}

/**
 * Tạo token ngay trước khi gửi, database chỉ giữ bản băm. Trả null khi link không còn cần gửi:
 * đã dùng hoặc đã hết hạn.
 */
export async function prepareEmailLink(tokenId: string, now: Date): Promise<EmailLink | null> {
  const request = await findPendingEmailToken(tokenId, now)
  if (request === null) return null
  const { purpose, user } = request
  const token = emailLinkToken(tokenId)
  await updateEmailTokenHash({ id: tokenId, tokenHash: hashToken(token), sentAt: now })
  // Token nằm sau dấu #: trình duyệt không gửi phần này lên server, nên không lọt vào log
  const link = `${new URL(LINK_PATHS[purpose], config.WEB_ORIGIN).href}#${token}`
  return { purpose, to: user.email, fullName: user.fullName, link }
}
