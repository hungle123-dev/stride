import { logger } from '../../../shared/infra/logger.ts'
import * as resetService from '../services/password-reset.service.ts'

/** `send` do worker.ts nối với module gửi email. */
export async function deliverPasswordResetsJob(
  send: resetService.SendPasswordReset,
): Promise<void> {
  const sent = await resetService.deliverPasswordResets(new Date(), send)
  if (sent > 0) logger.info({ sent }, 'password reset emails sent')
}
