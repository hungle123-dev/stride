import type { Worker } from 'bullmq'
import { BACKUP_STORAGE, config } from './config.ts'
import { deliverEmailLinksJob, purgeAuthDataJob } from './modules/account/index.ts'
import { deliverStockAlertsJob, purgeStockAlertsJob } from './modules/favorite/index.ts'
import {
  closeMailer,
  closeNotificationQueue,
  createNotificationWorker,
  notificationQueueJobs,
  outboxLagJob,
  purgeOutboxJob,
  relayOutboxJob,
  sendAccountEmail,
  sendOrderEmailJob,
  sendStockEmail,
} from './modules/notification/index.ts'
import { expireOverdueOrdersJob, reconcilePaymentsJob } from './modules/order/index.ts'
import { newestBackupAgeSeconds } from './shared/infra/backup-age.ts'
import { createOffsiteBackup } from './shared/infra/backup-offsite.ts'
import { logger } from './shared/infra/logger.ts'
import { registerWorkerMetrics, startMetricsServer } from './shared/infra/metrics.ts'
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
// Người quên mật khẩu hay vừa đăng ký đang chờ thư ở màn hình
const ACCOUNT_EMAIL_INTERVAL_MS = 5_000
// Hàng về không gấp tới từng giây
const STOCK_ALERT_INTERVAL_MS = 60 * 1_000
// pg_dump chạy mỗi ngày; bản mới lên R2 trễ nhất một giờ
const OFFSITE_BACKUP_INTERVAL_MS = 60 * 60 * 1_000

const redis = createRedisConnection(config.REDIS_URL, 'consumer')
redis.on('error', (error) => logger.warn({ err: error }, 'redis connection error'))

// Mỗi loại job thêm một Worker của BullMQ vào đây, dùng chung kết nối `redis`.
const workers: Worker[] = [
  createNotificationWorker(sendOrderEmailJob, {
    connection: redis,
    onFailure: (event, error, retrying) => {
      const context = { err: error, eventId: event.id, orderId: event.orderId }
      // FR-NTF-03: hết 5 lần thì email không tự gửi nữa, cần người xem hàng lỗi
      if (retrying) logger.warn(context, 'order email failed, will retry')
      else logger.error(context, 'order email failed, moved to dead-letter')
    },
  }),
]
for (const worker of workers) {
  worker.on('error', (error) => logger.warn({ err: error }, 'queue worker error'))
}

await redis.ping()

const loops = [
  repeatEvery(RELAY_INTERVAL_MS, relayOutboxJob, (error) => {
    // Redis hỏng: sự kiện vẫn nằm trong outbox, lần sau chuyển tiếp (FR-NTF-04)
    logger.warn({ err: error }, 'outbox relay failed')
  }),
  repeatEvery(PURGE_INTERVAL_MS, purgeOutboxJob, (error) => {
    logger.error({ err: error }, 'outbox purge failed')
  }),
  repeatEvery(PURGE_INTERVAL_MS, purgeStockAlertsJob, (error) => {
    logger.error({ err: error }, 'stock alert purge failed')
  }),
  repeatEvery(PURGE_INTERVAL_MS, purgeAuthDataJob, (error) => {
    logger.error({ err: error }, 'auth data purge failed')
  }),
  repeatEvery(
    ACCOUNT_EMAIL_INTERVAL_MS,
    () => deliverEmailLinksJob(sendAccountEmail),
    (error) => {
      logger.error({ err: error }, 'account email failed')
    },
  ),
  repeatEvery(
    STOCK_ALERT_INTERVAL_MS,
    () => deliverStockAlertsJob(sendStockEmail),
    (error) => {
      logger.error({ err: error }, 'stock alert email failed')
    },
  ),
  repeatEvery(EXPIRY_INTERVAL_MS, expireOverdueOrdersJob, (error) => {
    logger.error({ err: error }, 'overdue order expiry failed')
  }),
  // FR-PAY-06: cùng nhịp một phút; mỗi giao dịch chờ được hỏi tối đa vài lần trước khi đơn hết hạn
  repeatEvery(EXPIRY_INTERVAL_MS, reconcilePaymentsJob, (error) => {
    logger.error({ err: error }, 'payment reconciliation failed')
  }),
]
const { BACKUP_DIR } = config
const offsite =
  BACKUP_DIR && BACKUP_STORAGE ? createOffsiteBackup(BACKUP_STORAGE, BACKUP_DIR) : undefined
if (offsite) {
  loops.push(
    repeatEvery(OFFSITE_BACKUP_INTERVAL_MS, offsite.sync, (error) => {
      logger.error({ err: error }, 'offsite backup failed')
    }),
  )
}
registerWorkerMetrics({
  queueJobs: notificationQueueJobs,
  outboxLagSeconds: outboxLagJob,
  backupAgeSeconds: BACKUP_DIR ? () => newestBackupAgeSeconds(BACKUP_DIR, new Date()) : undefined,
  offsiteBackupAgeSeconds: offsite && (() => Promise.resolve(offsite.ageSeconds(new Date()))),
})
const metricsServer = startMetricsServer(config.WORKER_METRICS_PORT, config.METRICS_HOST)
logger.info({ workers: workers.length, loops: loops.length }, 'worker ready')

onShutdown(async () => {
  metricsServer.close()
  // Đợi lần relay đang chạy và job đang chạy xong; job chưa lấy vẫn nằm trong Redis.
  await Promise.all(loops.map((loop) => loop.stop()))
  await Promise.all(workers.map((worker) => worker.close()))
  await closeNotificationQueue()
  closeMailer()
  await redis.quit()
  await prisma.$disconnect()
})
