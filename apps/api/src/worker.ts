import type { Worker } from 'bullmq'
import { config } from './config.ts'
import { sendOrderEmailJob } from './jobs/notification.job.ts'
import { outboxLagJob, purgeOutboxJob, relayOutboxJob } from './jobs/outbox.job.ts'
import { expireOverdueOrdersJob, reconcilePaymentsJob } from './jobs/payment.job.ts'
import {
  closeNotificationQueue,
  createNotificationWorker,
  notificationQueueJobs,
} from './queues/notification.queue.ts'
import { logger } from './utils/logger.ts'
import { closeMailer } from './utils/mailer.ts'
import { registerWorkerMetrics, startMetricsServer } from './utils/metrics.ts'
import { prisma } from './utils/prisma.ts'
import { createRedisConnection } from './utils/redis.ts'
import { repeatEvery } from './utils/repeat.ts'

// Tiến trình thứ hai cạnh API (ADR-0011): chạy job nền, không nhận request HTTP.
// Cùng thời hạn tắt êm với API (08-operations mục 6): job đang chạy có 10 giây để xong.
const SHUTDOWN_TIMEOUT_MS = 10_000
// Email trễ tối đa chừng này sau khi đơn đổi trạng thái
const RELAY_INTERVAL_MS = 1_000
const PURGE_INTERVAL_MS = 60 * 60 * 1_000
// FR-PAY-07: đơn quá hạn bị huỷ trễ nhất một phút sau hạn
const EXPIRY_INTERVAL_MS = 60 * 1_000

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
  repeatEvery(EXPIRY_INTERVAL_MS, expireOverdueOrdersJob, (error) => {
    logger.error({ err: error }, 'overdue order expiry failed')
  }),
  // FR-PAY-06: cùng nhịp một phút; mỗi giao dịch chờ được hỏi tối đa vài lần trước khi đơn hết hạn
  repeatEvery(EXPIRY_INTERVAL_MS, reconcilePaymentsJob, (error) => {
    logger.error({ err: error }, 'payment reconciliation failed')
  }),
]
registerWorkerMetrics({ queueJobs: notificationQueueJobs, outboxLagSeconds: outboxLagJob })
const metricsServer = startMetricsServer(config.WORKER_METRICS_PORT, config.METRICS_HOST)
logger.info({ workers: workers.length, loops: loops.length }, 'worker ready')

let shuttingDown = false

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal }, 'worker shutting down')

  const forceExit = setTimeout(() => {
    logger.error('worker shutdown timed out, forcing exit')
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  forceExit.unref()

  metricsServer.close()
  // Đợi lần relay đang chạy và job đang chạy xong; job chưa lấy vẫn nằm trong Redis.
  await Promise.all(loops.map((loop) => loop.stop()))
  await Promise.all(workers.map((worker) => worker.close()))
  await closeNotificationQueue()
  closeMailer()
  await redis.quit()
  await prisma.$disconnect()
  clearTimeout(forceExit)
  process.exit(0)
}

process.on('SIGTERM', (signal) => void shutdown(signal))
process.on('SIGINT', (signal) => void shutdown(signal))
