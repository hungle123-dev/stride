import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { OrderEvent, StoredOrderEvent } from '../models/outbox-event.ts'

/** Ghi sự kiện trong transaction của thay đổi (FR-NTF-01): rollback thì sự kiện cũng mất. */
export async function insertOutboxEvent(event: OrderEvent, db: Db = prisma): Promise<void> {
  await db.outboxEvent.create({
    data: { type: event.type, orderId: event.orderId, payload: { ...event.payload } },
  })
}

/**
 * Khoá các sự kiện chưa chuyển, cũ nhất trước, tới khi transaction kết thúc. SKIP LOCKED: hai
 * worker chạy cùng lúc thì mỗi bên lấy một phần khác nhau, không bên nào phải chờ.
 */
export async function lockPendingOutboxEvents(
  limit: number,
  db: Db = prisma,
): Promise<StoredOrderEvent[]> {
  return db.$queryRaw<StoredOrderEvent[]>`
    SELECT id, type::text AS type, order_id AS "orderId", payload
    FROM outbox_events
    WHERE dispatched_at IS NULL
    ORDER BY created_at, id
    LIMIT ${limit}
    FOR UPDATE SKIP LOCKED
  `
}

export async function updateOutboxDispatchedAt(
  ids: string[],
  dispatchedAt: Date,
  db: Db = prisma,
): Promise<void> {
  await db.outboxEvent.updateMany({ where: { id: { in: ids } }, data: { dispatchedAt } })
}

/** Xoá sự kiện đã chuyển trước `before`; sự kiện chưa chuyển không bao giờ bị xoá. */
export async function deleteOutboxDispatchedBefore(before: Date, db: Db = prisma): Promise<number> {
  const { count } = await db.outboxEvent.deleteMany({ where: { dispatchedAt: { lt: before } } })
  return count
}

/** Thời điểm tạo của sự kiện chưa chuyển cũ nhất; null khi đã chuyển hết. */
export async function findOldestPendingOutboxCreatedAt(db: Db = prisma): Promise<Date | null> {
  const oldest = await db.outboxEvent.findFirst({
    where: { dispatchedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
  })
  return oldest?.createdAt ?? null
}
