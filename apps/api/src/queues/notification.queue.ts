import { Queue } from 'bullmq'
import type { Redis } from 'ioredis'
import { config } from '../config.ts'
import type { StoredOrderEvent } from '../models/outbox-event.ts'
import { createRedisConnection } from '../utils/redis.ts'

export const NOTIFICATION_QUEUE = 'notifications'

// BullMQ chỉ bỏ qua jobId trùng khi job cũ còn trong Redis. Giữ job đã xong 7 ngày, lâu hơn
// nhiều so với khoảng relay có thể đẩy lại một sự kiện (chết giữa lúc đẩy và lúc commit).
const KEEP_COMPLETED_SECONDS = 7 * 24 * 60 * 60

let producer: { queue: Queue; connection: Redis } | undefined

function notificationQueue(): Queue {
  if (producer === undefined) {
    const connection = createRedisConnection(config.REDIS_URL, 'producer')
    const queue = new Queue(NOTIFICATION_QUEUE, {
      connection,
      defaultJobOptions: { removeOnComplete: { age: KEEP_COMPLETED_SECONDS } },
    })
    producer = { queue, connection }
  }
  return producer.queue
}

/** Mỗi sự kiện một job, `jobId` là id sự kiện: đẩy lại sự kiện đã có thì không thêm job. */
export async function enqueueOrderEvents(events: readonly StoredOrderEvent[]): Promise<void> {
  await notificationQueue().addBulk(
    events.map((event) => ({ name: event.type, data: event, opts: { jobId: event.id } })),
  )
}

export async function closeNotificationQueue(): Promise<void> {
  if (producer === undefined) return
  const { queue, connection } = producer
  producer = undefined
  await queue.close()
  await connection.quit()
}
