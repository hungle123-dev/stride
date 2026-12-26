import { Queue, Worker } from 'bullmq'
import type { Redis } from 'ioredis'
import { config } from '../../../config.ts'
import { createRedisConnection } from '../../../shared/infra/redis.ts'
import type { NotificationEvent } from '../models/notification-event.ts'

export const NOTIFICATION_QUEUE = 'notifications'

// BullMQ chỉ bỏ qua jobId trùng khi job cũ còn trong Redis. Giữ job đã xong 7 ngày, lâu hơn
// nhiều so với khoảng relay có thể đẩy lại một sự kiện (chết giữa lúc đẩy và lúc commit).
const KEEP_COMPLETED_SECONDS = 7 * 24 * 60 * 60
// FR-NTF-03: tối đa 5 lần gửi, chờ 30 giây, 1, 2, 4 phút giữa các lần. Hết lượt thì job nằm ở
// hàng lỗi (tập failed của BullMQ) 30 ngày để tra cứu và đẩy lại bằng tay.
export const MAX_ATTEMPTS = 5
const RETRY_BASE_MS = 30_000
const KEEP_FAILED_SECONDS = 30 * 24 * 60 * 60
const BACKOFF_TYPE = 'notification'

let producer: { queue: Queue; connection: Redis } | undefined

function notificationQueue(): Queue {
  if (producer === undefined) {
    const connection = createRedisConnection(config.REDIS_URL, 'producer')
    const queue = new Queue(NOTIFICATION_QUEUE, {
      connection,
      defaultJobOptions: {
        attempts: MAX_ATTEMPTS,
        // Thời gian chờ tính ở Worker (backoffStrategy), để test đặt ngắn được
        backoff: { type: BACKOFF_TYPE },
        removeOnComplete: { age: KEEP_COMPLETED_SECONDS },
        removeOnFail: { age: KEEP_FAILED_SECONDS },
      },
    })
    producer = { queue, connection }
  }
  return producer.queue
}

/**
 * Mỗi sự kiện một job, `jobId` là id sự kiện: đẩy lại sự kiện đã có thì không thêm job. Báo có
 * hàng đi sau mọi thư khác, để một đợt hàng về không làm chậm thư đặt lại mật khẩu (BullMQ lấy
 * job không có `priority` trước).
 */
export async function enqueueEvents(events: readonly NotificationEvent[]): Promise<void> {
  await notificationQueue().addBulk(
    events.map((event) => ({
      name: event.type,
      data: event,
      opts: { jobId: event.id, ...(event.type === 'STOCK_ALERT_DUE' && { priority: 1 }) },
    })),
  )
}

/** Số job theo trạng thái (NFR-13); `waiting` tăng mãi nghĩa là worker không theo kịp. */
export function notificationQueueJobs(): Promise<Record<string, number>> {
  return notificationQueue().getJobCounts('waiting', 'prioritized', 'active', 'delayed', 'failed')
}

export async function closeNotificationQueue(): Promise<void> {
  if (producer === undefined) return
  const { queue, connection } = producer
  producer = undefined
  await queue.close()
  await connection.quit()
}

export interface NotificationWorkerOptions {
  connection: Redis
  /** Lần thử lại thứ n chờ `retryBaseMs × 2^(n-1)`. */
  retryBaseMs?: number
  /** Một lần gửi lỗi; `retrying` false nghĩa là hết lượt, job nằm lại ở hàng lỗi (FR-NTF-03). */
  onFailure: (event: NotificationEvent, error: Error, retrying: boolean) => void
}

/** Worker xử lý sự kiện của hàng đợi `notifications`; `handle` lỗi thì BullMQ thử lại. */
export function createNotificationWorker(
  handle: (event: NotificationEvent) => Promise<void>,
  { connection, retryBaseMs = RETRY_BASE_MS, onFailure }: NotificationWorkerOptions,
): Worker<NotificationEvent> {
  const worker = new Worker<NotificationEvent>(NOTIFICATION_QUEUE, (job) => handle(job.data), {
    connection,
    // Lần lượt từng job, để email của một đơn tới theo đúng thứ tự (đã nhận rồi mới đang giao).
    // Một shop nhỏ gửi vài chục email một giờ, chạy song song không cần thiết.
    concurrency: 1,
    settings: { backoffStrategy: (attemptsMade) => retryBaseMs * 2 ** (attemptsMade - 1) },
  })
  worker.on('failed', (job, error) => {
    if (job !== undefined) onFailure(job.data, error, job.attemptsMade < (job.opts.attempts ?? 1))
  })
  return worker
}
