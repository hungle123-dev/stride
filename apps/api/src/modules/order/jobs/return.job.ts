import { logger } from '../../../shared/infra/logger.ts'
import * as bankAccountPurgeService from '../services/bank-account-purge.service.ts'

export async function purgeBankAccountsJob(): Promise<void> {
  const cleared = await bankAccountPurgeService.purgeBankAccounts(new Date())
  if (cleared > 0) logger.info({ cleared }, 'bank accounts of closed returns cleared')
}
