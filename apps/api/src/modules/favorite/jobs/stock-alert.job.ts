import { logger } from '../../../shared/infra/logger.ts'
import * as alertService from '../services/stock-alert.service.ts'

export async function queueStockAlertsJob(): Promise<void> {
  const queued = await alertService.queueStockAlerts(new Date())
  if (queued > 0) logger.info({ queued }, 'stock alerts queued')
}

export async function purgeStockAlertsJob(): Promise<void> {
  const deleted = await alertService.purgeStockAlerts(new Date())
  logger.info({ deleted }, 'stock alerts purged')
}
