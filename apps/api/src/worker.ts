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
import {
  expireOverdueOrdersJob,
  purgeBankAccountsJob,
  reconcileDaysJob,
  reconcilePaymentsJob,
} from './modules/order/index.ts'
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

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

const { BACKUP_DIR } = config
const offsite =
  BACKUP_DIR && BACKUP_STORAGE ? createOffsiteBackup(BACKUP_STORAGE, BACKUP_DIR) : undefined

interface Task {
  /** Nhãn số đo; cảnh báo `task-stale` dựa vào tên này */
  name: string
  everyMs: number
  run: () => Promise<void>
}

/**
 * Mọi việc lặp lại. Chạy ngay lúc khởi động rồi theo nhịp riêng, không qua hàng đợi: huỷ đơn và
 * đối soát chỉ cần database nên phải chạy được cả khi Redis hỏng. Lỗi thì ghi log, lần sau làm lại.
 */
const tasks: Task[] = [
  // Email trễ tối đa chừng này; Redis hỏng thì sự kiện vẫn nằm trong outbox (FR-NTF-04)
  { name: 'outbox-relay', everyMs: SECOND, run: relayOutboxJob },
  // FR-PAY-07: đơn quá hạn bị huỷ trễ nhất một phút sau hạn
  { name: 'order-expiry', everyMs: MINUTE, run: expireOverdueOrdersJob },
  // FR-PAY-06: mỗi giao dịch tự có nhịp hỏi riêng (5 phút trở lên), đây chỉ là nhịp xem ai tới lượt
  { name: 'payment-reconciliation', everyMs: MINUTE, run: reconcilePaymentsJob },
  // FR-PAY-08: mỗi ngày làm một lần; chạy mỗi giờ để làm bù khi worker tắt hay cổng hỏng
  { name: 'daily-reconciliation', everyMs: HOUR, run: reconcileDaysJob },
  // Hàng về không gấp tới từng giây
  { name: 'stock-alerts', everyMs: MINUTE, run: queueStockAlertsJob },
  // Trang tổng quan vẫn đúng khi trễ: ngày chưa chốt được tính trực tiếp
  { name: 'sales-days', everyMs: HOUR, run: closeSalesDaysJob },
  // Bốn việc dọn dữ liệu cũ: trễ vài giờ không ai thấy
  { name: 'outbox-purge', everyMs: HOUR, run: purgeOutboxJob },
  { name: 'stock-alert-purge', everyMs: HOUR, run: purgeStockAlertsJob },
  { name: 'auth-purge', everyMs: HOUR, run: purgeAuthDataJob },
  { name: 'bank-account-purge', everyMs: HOUR, run: purgeBankAccountsJob },
  // pg_dump chạy mỗi ngày; bản mới lên R2 trễ nhất một giờ
  ...(offsite ? [{ name: 'offsite-backup', everyMs: HOUR, run: () => offsite.sync() }] : []),
]
const loops = tasks.map(({ name, everyMs, run }) =>
  repeatEvery(name, everyMs, run, (error) => {
    logger.error({ err: error, task: name }, 'worker task failed')
  }),
)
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
