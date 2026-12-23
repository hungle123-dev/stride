import * as paymentExpiryService from '../services/payment-expiry.service.ts'
import { logger } from '../utils/logger.ts'

export async function expireOverdueOrdersJob(): Promise<void> {
  const expired = await paymentExpiryService.expireOverdueOrders(new Date())
  if (expired > 0) logger.info({ expired }, 'overdue online orders cancelled')
}
