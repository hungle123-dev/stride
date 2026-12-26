import { logger } from '../../../shared/infra/logger.ts'
import * as alertService from '../services/stock-alert.service.ts'

/** `send` do worker.ts nối với module gửi email. */
export async function deliverStockAlertsJob(send: alertService.SendStockAlert): Promise<void> {
  const sent = await alertService.deliverStockAlerts(new Date(), send)
  if (sent > 0) logger.info({ sent }, 'stock alerts sent')
}

export async function purgeStockAlertsJob(): Promise<void> {
  const deleted = await alertService.purgeStockAlerts(new Date())
  logger.info({ deleted }, 'stock alerts purged')
}
