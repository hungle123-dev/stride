import { config } from '../../../config.ts'
import { hashToken, newRefreshToken } from '../../../shared/infra/tokens.ts'
import type { MailEvent } from '../../../shared/models/mail-event.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import {
  findPendingEmailToken,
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
export async function requestEmailLink(data: {
  userId: string
  purpose: EmailTokenPurpose
  expiresAt: Date
}): Promise<void> {
  await runInTransaction(async (tx) => {
    const tokenId = await insertEmailToken(data, tx)
    const event: MailEvent = { type: 'EMAIL_LINK_REQUESTED', payload: { tokenId } }
    await insertOutboxEvent(event, tx)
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
  const token = newRefreshToken()
  await updateEmailTokenHash({ id: tokenId, tokenHash: hashToken(token), sentAt: now })
  // Token nằm sau dấu #: trình duyệt không gửi phần này lên server, nên không lọt vào log
  const link = `${new URL(LINK_PATHS[purpose], config.WEB_ORIGIN).href}#${token}`
  return { purpose, to: user.email, fullName: user.fullName, link }
}
