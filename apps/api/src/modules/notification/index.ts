// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { closeMailer } from './infra/mailer.ts'
export { sendOrderEmailJob } from './jobs/notification.job.ts'
export { sendAccountEmail, sendStockEmail } from './services/notification.service.ts'
export { outboxLagJob, purgeOutboxJob, relayOutboxJob } from './jobs/outbox.job.ts'
export {
  closeNotificationQueue,
  createNotificationWorker,
  notificationQueueJobs,
} from './queues/notification.queue.ts'
