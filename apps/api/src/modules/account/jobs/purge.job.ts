import { logger } from '../../../shared/infra/logger.ts'
import * as purgeService from '../services/purge.service.ts'

export async function purgeAuthDataJob(): Promise<void> {
  const deleted = await purgeService.purgeAuthData(new Date())
  logger.info(deleted, 'auth data purged')
}
