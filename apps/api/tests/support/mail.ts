import type { MailMessage } from '../../src/modules/notification/infra/mailer.ts'
import {
  sendEventEmail,
  type SendMail,
} from '../../src/modules/notification/services/notification.service.ts'
import { relayOutbox } from '../../src/modules/notification/services/outbox.service.ts'

/**
 * Làm việc của relay và worker trong một lượt: gửi email của mọi sự kiện đang chờ, trả các thư
 * đã gửi. `send` ném lỗi thì sự kiện ở lại, như job chờ thử lại.
 */
export async function deliverMail(send?: SendMail): Promise<MailMessage[]> {
  const sent: MailMessage[] = []
  const deliver: SendMail = async (message) => {
    await send?.(message)
    sent.push(message)
  }
  await relayOutbox(new Date(), async (events) => {
    for (const event of events) await sendEventEmail(event, deliver)
  })
  return sent
}
