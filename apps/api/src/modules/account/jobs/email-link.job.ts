import { logger } from '../../../shared/infra/logger.ts'
import * as linkService from '../services/email-link.service.ts'

/** `send` do worker.ts nối với module gửi email. */
export async function deliverEmailLinksJob(send: linkService.SendEmailLink): Promise<void> {
  const sent = await linkService.deliverEmailLinks(new Date(), send)
  if (sent > 0) logger.info({ sent }, 'account emails sent')
}
