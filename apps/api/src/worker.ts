import type { Worker } from 'bullmq'
import { config } from './config.ts'
import { purgeOutboxJob, relayOutboxJob } from './jobs/outbox.job.ts'
import { closeNotificationQueue } from './queues/notification.queue.ts'
import { logger } from './utils/logger.ts'
import { prisma } from './utils/prisma.ts'
import { createRedisConnection } from './utils/redis.ts'
import { repeatEvery } from './utils/repeat.ts'

// Tiến trình thứ hai cạnh API (ADR-0011): chạy job nền, không nhận request HTTP.
// Cùng thời hạn tắt êm với API (08-operations mục 6): job đang chạy có 10 giây để xong.
const SHUTDOWN_TIMEOUT_MS = 10_000
// Email trễ tối đa chừng này sau khi đơn đổi trạng thái
const RELAY_INTERVAL_MS = 1_000
const PURGE_INTERVAL_MS = 60 * 60 * 1_000

const redis = createRedisConnection(config.REDIS_URL, 'consumer')
redis.on('error', (error) => logger.warn({ err: error }, 'redis connection error'))

// Mỗi loại job thêm một Worker của BullMQ vào đây, dùng chung kết nối `redis`.
const workers: Worker[] = []

await redis.ping()

const loops = [
  repeatEvery(RELAY_INTERVAL_MS, relayOutboxJob, (error) => {
    // Redis hỏng: sự kiện vẫn nằm trong outbox, lần sau chuyển tiếp (FR-NTF-04)
    logger.warn({ err: error }, 'outbox relay failed')
  }),
  repeatEvery(PURGE_INTERVAL_MS, purgeOutboxJob, (error) => {
    logger.error({ err: error }, 'outbox purge failed')
  }),
]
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

  // Đợi lần relay đang chạy và job đang chạy xong; job chưa lấy vẫn nằm trong Redis.
  await Promise.all(loops.map((loop) => loop.stop()))
  await Promise.all(workers.map((worker) => worker.close()))
  await closeNotificationQueue()
  await redis.quit()
  await prisma.$disconnect()
  clearTimeout(forceExit)
  process.exit(0)
}

process.on('SIGTERM', (signal) => void shutdown(signal))
process.on('SIGINT', (signal) => void shutdown(signal))
