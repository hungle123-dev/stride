import type { OrderEvent } from '../models/outbox-event.ts'
import { prisma } from '../utils/prisma.ts'
import type { Db } from './transaction.repository.ts'

/** Ghi sự kiện trong transaction của thay đổi (FR-NTF-01): rollback thì sự kiện cũng mất. */
export async function insertOutboxEvent(event: OrderEvent, db: Db = prisma): Promise<void> {
  await db.outboxEvent.create({
    data: { type: event.type, orderId: event.orderId, payload: { ...event.payload } },
  })
}
