import { Queue } from 'bullmq'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { config } from '../../../src/config.ts'
import type { NotificationEvent } from '../../../src/modules/notification/models/notification-event.ts'
import {
  closeNotificationQueue,
  enqueueEvents,
  NOTIFICATION_QUEUE,
} from '../../../src/modules/notification/queues/notification.queue.ts'
import {
  purgeOutbox,
  relayOutbox,
} from '../../../src/modules/notification/services/outbox.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { createRedisConnection } from '../../../src/shared/infra/redis.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makeOutboxEvent } from '../../support/factories.ts'

const NOW = new Date('2026-12-23T10:00:00Z')
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000)
const connection = createRedisConnection(config.REDIS_URL, 'consumer')
const queue = new Queue(NOTIFICATION_QUEUE, { connection })

beforeEach(async () => {
  await resetDatabase()
  await queue.obliterate({ force: true })
})
afterAll(async () => {
  await closeNotificationQueue()
  await queue.close()
  await connection.quit()
  await prisma.$disconnect()
})

/** `count` sự kiện ORDER_PLACED chưa chuyển của cùng một đơn. */
async function pendingEvents(count: number) {
  const { id: orderId } = await makeOrder()
  const events = []
  for (let i = 0; i < count; i += 1) events.push(await makeOutboxEvent({ orderId }))
  return events
}

async function jobIds() {
  return (await queue.getJobs(['waiting'])).map((job) => job.id).toSorted()
}

describe('outbox relay', () => {
  it('FR-NTF-01: pushes each pending event as a job keyed by its id, then marks it dispatched', async () => {
    const ids = (await pendingEvents(3)).map((event) => event.id).toSorted()

    expect(await relayOutbox(NOW)).toBe(3)

    expect(await jobIds()).toEqual(ids)
    const job = await queue.getJob(ids[0] ?? '')
    expect(job?.data).toMatchObject({ id: ids[0], type: 'ORDER_PLACED', payload: {} })
    const rows = await prisma.outboxEvent.findMany()
    expect(rows.every((row) => row.dispatchedAt?.getTime() === NOW.getTime())).toBe(true)
  })

  it('FR-NTF-01: running again pushes nothing new', async () => {
    await pendingEvents(2)
    await relayOutbox(NOW)

    expect(await relayOutbox(NOW)).toBe(0)
    expect(await jobIds()).toHaveLength(2)
  })

  it('FR-NTF-01: relays more than one batch in a single run', async () => {
    await pendingEvents(150)

    expect(await relayOutbox(NOW)).toBe(150)
    expect(await prisma.outboxEvent.count({ where: { dispatchedAt: null } })).toBe(0)
  })

  it('FR-NTF-04: keeps events pending when the queue rejects them', async () => {
    await pendingEvents(2)
    const broken = () => Promise.reject(new Error('Redis down'))

    await expect(relayOutbox(NOW, broken)).rejects.toThrow('Redis down')

    expect(await prisma.outboxEvent.count({ where: { dispatchedAt: null } })).toBe(2)
  })

  it('FR-NTF-03: an event pushed before a crash is not queued twice on the next run', async () => {
    await pendingEvents(2)
    // Đẩy được rồi mới chết, trước khi kịp đánh dấu: transaction rollback, sự kiện còn chờ
    const crashAfterPush = async (events: readonly NotificationEvent[]) => {
      await enqueueEvents(events)
      throw new Error('crash before commit')
    }
    await expect(relayOutbox(NOW, crashAfterPush)).rejects.toThrow('crash')

    expect(await relayOutbox(NOW)).toBe(2)
    expect(await jobIds()).toHaveLength(2)
  })

  it('NTF-01: removes dispatched events older than 7 days and never pending ones', async () => {
    await makeOutboxEvent({ dispatchedAt: daysAgo(8) })
    const recent = await makeOutboxEvent({ dispatchedAt: daysAgo(6) })
    const [pending] = await pendingEvents(1)

    expect(await purgeOutbox(NOW)).toBe(1)

    const left = (await prisma.outboxEvent.findMany({ select: { id: true } })).map((row) => row.id)
    expect(left.toSorted()).toEqual([recent.id, pending?.id].toSorted())
  })
})
