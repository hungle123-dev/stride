import { logger } from '../../../shared/infra/logger.ts'
import type { NotificationEvent } from '../models/notification-event.ts'
import * as notificationService from '../services/notification.service.ts'

export async function sendEmailJob(event: NotificationEvent): Promise<void> {
  await notificationService.sendEventEmail(event)
  // Không ghi email khách vào log: id sự kiện và id đơn đủ để tra
  logger.info({ eventId: event.id, orderId: event.orderId, type: event.type }, 'email job done')
}
