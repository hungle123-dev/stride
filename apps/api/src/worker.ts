import type { Worker } from 'bullmq'
import { config } from './config.ts'
import { logger } from './utils/logger.ts'
import { createRedisConnection } from './utils/redis.ts'

// Tiến trình thứ hai cạnh API (ADR-0011): chạy job nền, không nhận request HTTP.
// Cùng thời hạn tắt êm với API (08-operations mục 6): job đang chạy có 10 giây để xong.
const SHUTDOWN_TIMEOUT_MS = 10_000

const redis = createRedisConnection(config.REDIS_URL)
redis.on('error', (error) => logger.warn({ err: error }, 'redis connection error'))

// Mỗi loại job thêm một Worker của BullMQ vào đây, dùng chung kết nối `redis`.
const workers: Worker[] = []

await redis.ping()
logger.info({ workers: workers.length }, 'worker ready')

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

  // close() đợi job đang chạy xong rồi mới trả về; job chưa lấy vẫn nằm trong Redis.
  await Promise.all(workers.map((worker) => worker.close()))
  await redis.quit()
  clearTimeout(forceExit)
  process.exit(0)
}

process.on('SIGTERM', (signal) => void shutdown(signal))
process.on('SIGINT', (signal) => void shutdown(signal))
