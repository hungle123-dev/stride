import { logger } from '../../../shared/infra/logger.ts'
import * as outboxService from '../services/outbox.service.ts'

// Như controller: tạo `now`, gọi service, ghi log kết quả.

export async function relayOutboxJob(): Promise<void> {
  const relayed = await outboxService.relayOutbox(new Date())
  if (relayed > 0) logger.debug({ relayed }, 'outbox relayed')
}

export async function purgeOutboxJob(): Promise<void> {
  const deleted = await outboxService.purgeOutbox(new Date())
  logger.info({ deleted }, 'outbox purged')
}

export function outboxLagJob(): Promise<number> {
  return outboxService.outboxLagSeconds(new Date())
}
