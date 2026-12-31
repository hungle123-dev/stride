import { statfs } from 'node:fs/promises'
import type { Worker } from 'bullmq'
import { BACKUP_STORAGE, config } from './config.ts'
import { purgeAuthDataJob } from './modules/account/index.ts'
import { closeSalesDaysJob } from './modules/dashboard/index.ts'
import { purgeStockAlertsJob, queueStockAlertsJob } from './modules/favorite/index.ts'
import {
  closeMailer,
  closeNotificationQueue,
  createNotificationWorker,
  notificationQueueJobs,
  outboxLagJob,
  purgeOutboxJob,
  relayOutboxJob,
  sendEmailJob,
} from './modules/notification/index.ts'
import { expireOverdueOrdersJob, reconcilePaymentsJob } from './modules/order/index.ts'
import { newestBackupAgeSeconds } from './shared/infra/backup-age.ts'
import { createOffsiteBackup } from './shared/infra/backup-offsite.ts'
import { logger } from './shared/infra/logger.ts'
import {
  emailsDeadLettered,
  registerWorkerMetrics,
  startMetricsServer,
} from './shared/infra/metrics.ts'
import { prisma } from './shared/infra/prisma.ts'
import { createRedisConnection } from './shared/infra/redis.ts'
import { repeatEvery } from './shared/infra/repeat.ts'
import { onShutdown } from './shared/infra/shutdown.ts'

// Tiến trình thứ hai cạnh API (ADR-0011): chạy job nền, không nhận request HTTP.
// Email trễ tối đa chừng này sau khi đơn đổi trạng thái
const RELAY_INTERVAL_MS = 1_000
const PURGE_INTERVAL_MS = 60 * 60 * 1_000
// FR-PAY-07: đơn quá hạn bị huỷ trễ nhất một phút sau hạn
const EXPIRY_INTERVAL_MS = 60 * 1_000
// Hàng về không gấp tới từng giây
const STOCK_ALERT_INTERVAL_MS = 60 * 1_000
// pg_dump chạy mỗi ngày; bản mới lên R2 trễ nhất một giờ
const OFFSITE_BACKUP_INTERVAL_MS = 60 * 60 * 1_000

const redis = createRedisConnection(config.REDIS_URL, 'consumer')
redis.on('error', (error) => logger.warn({ err: error }, 'redis connection error'))

// Mỗi loại job thêm một Worker của BullMQ vào đây, dùng chung kết nối `redis`.
const workers: Worker[] = [
  createNotificationWorker(sendEmailJob, {
    connection: redis,
    onFailure: (event, error, retrying) => {
      const context = { err: error, eventId: event.id, orderId: event.orderId, type: event.type }
      // FR-NTF-03: hết 11 lần thì email không tự gửi nữa, cần người xem hàng lỗi
      if (retrying) logger.warn(context, 'email failed, will retry')
      else {
        emailsDeadLettered.inc()
        logger.error(context, 'email failed, moved to dead-letter')
      }
    },
  }),
]
for (const worker of workers) {
  worker.on('error', (error) => logger.warn({ err: error }, 'queue worker error'))
}

// Không chờ Redis ở đây: việc chỉ cần database (huỷ đơn quá hạn, đối soát) phải chạy được ngay
const loops = [
  repeatEvery('outbox-relay', RELAY_INTERVAL_MS, relayOutboxJob, (error) => {
    // Redis hỏng: sự kiện vẫn nằm trong outbox, lần sau chuyển tiếp (FR-NTF-04)
    logger.warn({ err: error }, 'outbox relay failed')
  }),
  repeatEvery('sales-days', PURGE_INTERVAL_MS, closeSalesDaysJob, (error) => {
    // Trang tổng quan vẫn đúng: ngày chưa chốt được tính trực tiếp
    logger.error({ err: error }, 'closing sales days failed')
  }),
  repeatEvery('outbox-purge', PURGE_INTERVAL_MS, purgeOutboxJob, (error) => {
    logger.error({ err: error }, 'outbox purge failed')
  }),
  repeatEvery('stock-alert-purge', PURGE_INTERVAL_MS, purgeStockAlertsJob, (error) => {
    logger.error({ err: error }, 'stock alert purge failed')
  }),
  repeatEvery('auth-purge', PURGE_INTERVAL_MS, purgeAuthDataJob, (error) => {
    logger.error({ err: error }, 'auth data purge failed')
  }),
  repeatEvery('stock-alerts', STOCK_ALERT_INTERVAL_MS, queueStockAlertsJob, (error) => {
    logger.error({ err: error }, 'stock alert queueing failed')
  }),
  repeatEvery('order-expiry', EXPIRY_INTERVAL_MS, expireOverdueOrdersJob, (error) => {
    logger.error({ err: error }, 'overdue order expiry failed')
  }),
  // FR-PAY-06: cùng nhịp một phút; mỗi giao dịch chờ được hỏi tối đa vài lần trước khi đơn hết hạn
  repeatEvery('payment-reconciliation', EXPIRY_INTERVAL_MS, reconcilePaymentsJob, (error) => {
    logger.error({ err: error }, 'payment reconciliation failed')
  }),
]
const { BACKUP_DIR } = config
const offsite =
  BACKUP_DIR && BACKUP_STORAGE ? createOffsiteBackup(BACKUP_STORAGE, BACKUP_DIR) : undefined
if (offsite) {
  loops.push(
    repeatEvery('offsite-backup', OFFSITE_BACKUP_INTERVAL_MS, offsite.sync, (error) => {
      logger.error({ err: error }, 'offsite backup failed')
    }),
  )
}
registerWorkerMetrics({
  queueJobs: notificationQueueJobs,
  outboxLagSeconds: outboxLagJob,
  backupAgeSeconds: BACKUP_DIR ? () => newestBackupAgeSeconds(BACKUP_DIR, new Date()) : undefined,
  offsiteBackupAgeSeconds: offsite && (() => Promise.resolve(offsite.ageSeconds(new Date()))),
  diskFreeRatio: BACKUP_DIR
    ? () => statfs(BACKUP_DIR).then(({ bavail, blocks }) => bavail / blocks)
    : undefined,
})
const metricsServer = startMetricsServer(config.WORKER_METRICS_PORT, config.METRICS_HOST)
logger.info({ workers: workers.length, loops: loops.length }, 'worker ready')

onShutdown(async () => {
  metricsServer.close()
  // Ngừng nhận job ngay, rồi đợi job và các vòng đang chạy xong; chờ vòng lặp trước thì job mới
  // vẫn được lấy và có thể bị giết giữa lúc gửi thư. Job chưa lấy vẫn nằm trong Redis.
  await Promise.all([
    ...workers.map((worker) => worker.close()),
    ...loops.map((loop) => loop.stop()),
  ])
  await closeNotificationQueue()
  closeMailer()
  await redis.quit()
  await prisma.$disconnect()
})
