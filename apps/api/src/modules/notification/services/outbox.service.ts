import { DAY_MS } from '../../../shared/models/vietnam-day.ts'
import {
  deleteOutboxDispatchedBefore,
  findOldestPendingOutboxCreatedAt,
  lockPendingOutboxEvents,
  updateOutboxDispatchedAt,
} from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import type { NotificationEvent } from '../models/notification-event.ts'
import { enqueueEvents } from '../queues/notification.queue.ts'

const BATCH_SIZE = 100
/** Sự kiện đã chuyển giữ 7 ngày để tra cứu khi khách hỏi về email, rồi xoá. */
const RETENTION_MS = 7 * DAY_MS

export type Publish = (events: readonly NotificationEvent[]) => Promise<void>

/**
 * Chuyển sự kiện chưa chuyển sang hàng đợi rồi đánh dấu, lần lượt từng lô (ADR-0011). Đẩy lỗi
 * thì cả lô rollback và nằm lại cho lần sau. Chết sau khi đẩy mà trước khi commit thì lần sau
 * đẩy lại cùng jobId, hàng đợi bỏ qua: không sự kiện nào thành hai job. `publish` truyền vào
 * được để test giả lập hàng đợi hỏng.
 */
export async function relayOutbox(now: Date, publish: Publish = enqueueEvents): Promise<number> {
  let relayed = 0
  for (;;) {
    const count = await relayBatch(now, publish)
    relayed += count
    if (count < BATCH_SIZE) return relayed
  }
}

function relayBatch(now: Date, publish: Publish): Promise<number> {
  return runInTransaction(async (tx) => {
    const events = await lockPendingOutboxEvents(BATCH_SIZE, tx)
    if (events.length === 0) return 0
    // Bảng chỉ có các loại của NotificationEvent; payload do chính code ghi, theo đúng kiểu đó
    await publish(events as NotificationEvent[])
    const ids = events.map((event) => event.id)
    await updateOutboxDispatchedAt(ids, now, tx)
    return events.length
  })
}

/** Dọn sự kiện đã chuyển quá 7 ngày, để bảng outbox không lớn mãi (ADR-0011). */
export function purgeOutbox(now: Date): Promise<number> {
  return deleteOutboxDispatchedBefore(new Date(now.getTime() - RETENTION_MS))
}

/** Độ trễ của outbox (NFR-13): sự kiện cũ nhất đã chờ bao lâu mà chưa sang hàng đợi, giây. */
export async function outboxLagSeconds(now: Date): Promise<number> {
  const oldest = await findOldestPendingOutboxCreatedAt()
  return oldest === null ? 0 : Math.max(0, (now.getTime() - oldest.getTime()) / 1000)
}
