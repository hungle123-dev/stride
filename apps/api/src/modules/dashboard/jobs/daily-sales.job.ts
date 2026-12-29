import { logger } from '../../../shared/infra/logger.ts'
import * as dailySalesService from '../services/daily-sales.service.ts'

export async function closeSalesDaysJob(): Promise<void> {
  const days = await dailySalesService.closeSalesDays(new Date())
  if (days > 0) logger.info({ days }, 'sales days closed')
}
