import { logger } from '../../../shared/infra/logger.ts'
import type { StoredOrderEvent } from '../../order/index.ts'
import * as notificationService from '../services/notification.service.ts'

export async function sendOrderEmailJob(event: StoredOrderEvent): Promise<void> {
  await notificationService.sendOrderEmail(event)
  // Không ghi email khách vào log: id sự kiện và id đơn đủ để tra
  logger.info({ eventId: event.id, orderId: event.orderId, type: event.type }, 'order email sent')
}
