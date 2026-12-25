import { config } from '../../../config.ts'
import { hashToken, newRefreshToken } from '../../../shared/infra/tokens.ts'
import {
  claimEmailToken,
  findUnsentEmailTokens,
  releaseEmailToken,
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
  requestId: string
}

export type SendEmailLink = (mail: EmailLink) => Promise<void>

/** Gửi các yêu cầu đang chờ; một email lỗi thì yêu cầu đó ở lại, các yêu cầu khác vẫn đi. */
export async function deliverEmailLinks(now: Date, send: SendEmailLink): Promise<number> {
  let sent = 0
  const failures: unknown[] = []
  for (const { id, purpose, user } of await findUnsentEmailTokens(now)) {
    const token = newRefreshToken()
    if (!(await claimEmailToken({ id, tokenHash: hashToken(token), at: now }))) continue
    // Token nằm sau dấu #: trình duyệt không gửi phần này lên server, nên không lọt vào log
    const link = `${new URL(LINK_PATHS[purpose], config.WEB_ORIGIN).href}#${token}`
    try {
      await send({ purpose, to: user.email, fullName: user.fullName, link, requestId: id })
      sent++
    } catch (error) {
      await releaseEmailToken(id)
      failures.push(error)
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, 'account email failed')
  return sent
}
