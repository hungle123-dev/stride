import { logger } from '../../../shared/infra/logger.ts'
import { paymentMismatches } from '../../../shared/infra/metrics.ts'
import * as dailyReconciliationService from '../services/daily-reconciliation.service.ts'
import * as paymentExpiryService from '../services/payment-expiry.service.ts'
import * as reconciliationService from '../services/payment-reconciliation.service.ts'

export async function expireOverdueOrdersJob(): Promise<void> {
  const expired = await paymentExpiryService.expireOverdueOrders(new Date())
  if (expired > 0) logger.info({ expired }, 'overdue online orders cancelled')
}

export async function reconcilePaymentsJob(): Promise<void> {
  const report = await reconciliationService.reconcilePendingPayments(new Date())
  // Sai chữ ký hay gọi không được là dấu hiệu cấu hình sai hoặc VNPay có sự cố
  if (report.rejected > 0 || report.unreachable > 0) logger.warn(report, 'payment reconciliation')
  else if (report.settled > 0) logger.info(report, 'payment reconciliation')
}

export async function reconcileDaysJob(): Promise<void> {
  const mismatches = await dailyReconciliationService.reconcileDays(new Date())
  paymentMismatches.set(mismatches)
  if (mismatches > 0) logger.error({ mismatches }, 'daily payment reconciliation found mismatches')
}
