import { Queue, Worker } from 'bullmq'
import type { Redis } from 'ioredis'
import { config } from '../../../config.ts'
import { createRedisConnection } from '../../../shared/infra/redis.ts'
import type { NotificationEvent } from '../models/notification-event.ts'

export const NOTIFICATION_QUEUE = 'notifications'

// BullMQ chỉ bỏ qua jobId trùng khi job cũ còn trong Redis. Giữ job đã xong 7 ngày, lâu hơn
// nhiều so với khoảng relay có thể đẩy lại một sự kiện (chết giữa lúc đẩy và lúc commit).
const KEEP_COMPLETED_SECONDS = 7 * 24 * 60 * 60
// FR-NTF-03: tối đa 11 lần gửi, chờ 30 giây rồi gấp đôi, tổng khoảng 8,5 giờ: máy chủ thư hỏng qua
// đêm vẫn gửi được. Hết lượt thì job nằm ở hàng lỗi (tập failed của BullMQ) 30 ngày để đẩy lại bằng tay.
export const MAX_ATTEMPTS = 11
const RETRY_BASE_MS = 30_000
const KEEP_FAILED_SECONDS = 30 * 24 * 60 * 60
const BACKOFF_TYPE = 'notification'
// Vài thư cùng lúc để một đợt hàng về không nghẽn hàng đợi; trần mỗi giây để dưới giới hạn gửi
// của nhà cung cấp SMTP (số đo ở docs/11)
const CONCURRENCY = 5
const MAX_PER_SECOND = 8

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

/**
 * Việc cùng khoá chạy nối nhau theo thứ tự nhận, khác khoá thì song song. Chỉ giữ trong một tiến
 * trình: đủ cho một worker.
 */
function createSerializer() {
  const tails = new Map<string, Promise<unknown>>()
  return (key: string, work: () => Promise<void>): Promise<void> => {
    const run = (tails.get(key) ?? Promise.resolve()).then(work)
    const tail: Promise<unknown> = run
      .catch(() => {})
      .then(() => {
        if (tails.get(key) === tail) tails.delete(key)
      })
    tails.set(key, tail)
    return run
  }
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
  const oneByOne = createSerializer()
  const sendInOrder = ({ data }: { data: NotificationEvent }) =>
    data.orderId === null ? handle(data) : oneByOne(data.orderId, () => handle(data))
  const worker = new Worker<NotificationEvent>(NOTIFICATION_QUEUE, sendInOrder, {
    connection,
    concurrency: CONCURRENCY,
    limiter: { max: MAX_PER_SECOND, duration: 1000 },
    // Lệch ngẫu nhiên ±25%: máy chủ thư sống lại thì các thư hỏng cùng lúc không dội về một lượt
    settings: {
      backoffStrategy: (attemptsMade) =>
        retryBaseMs * 2 ** (attemptsMade - 1) * (0.75 + Math.random() / 2),
    },
  })
  worker.on('failed', (job, error) => {
    // Không đếm attemptsMade: job treo quá số lần thì BullMQ đánh hỏng hẳn dù còn lượt. Chỉ job đã
    // hỏng hẳn mới có finishedOn
    if (job !== undefined) onFailure(job.data, error, job.finishedOn === undefined)
  })
  return worker
}
