import { randomUUID } from 'node:crypto'
import { Queue, UnrecoverableError, type Worker } from 'bullmq'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { config } from '../../../src/config.ts'
import { sendMail, type MailMessage } from '../../../src/modules/notification/infra/mailer.ts'
import {
  closeNotificationQueue,
  createNotificationWorker,
  enqueueEvents,
  MAX_ATTEMPTS,
  NOTIFICATION_QUEUE,
} from '../../../src/modules/notification/queues/notification.queue.ts'
import {
  sendEventEmail,
  type SendMail,
} from '../../../src/modules/notification/services/notification.service.ts'
import type { StoredOrderEvent } from '../../../src/modules/order/models/outbox-event.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { createRedisConnection } from '../../../src/shared/infra/redis.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makeOutboxEvent, makeUser } from '../../support/factories.ts'

const connection = createRedisConnection(config.REDIS_URL, 'consumer')
const queue = new Queue(NOTIFICATION_QUEUE, { connection })
const workers: Worker[] = []

beforeEach(async () => {
  await resetDatabase()
  await queue.obliterate({ force: true })
})
afterEach(async () => {
  await Promise.all(workers.splice(0).map((worker) => worker.close()))
})
afterAll(async () => {
  await closeNotificationQueue()
  await queue.close()
  await connection.quit()
  await prisma.$disconnect()
})

/** Đơn của khách An cùng sự kiện ORDER_PLACED đã lưu của nó. */
async function placedEvent() {
  const user = await makeUser({ email: 'an@example.com', fullName: 'Nguyễn An' })
  const order = await makeOrder({ userId: user.id })
  const { id } = await makeOutboxEvent({ orderId: order.id })
  const event: StoredOrderEvent = { id, type: 'ORDER_PLACED', orderId: order.id, payload: {} }
  return { event, order }
}

/** Hộp thư giả: `failures` lần gửi đầu lỗi, các lần sau nhận thư. */
function mailbox(failures = 0) {
  const sent: MailMessage[] = []
  let calls = 0
  const send: SendMail = (message) => {
    calls += 1
    if (calls <= failures) return Promise.reject(new Error('SMTP down'))
    sent.push(message)
    return Promise.resolve()
  }
  return { sent, send, calls: () => calls }
}

function startWorker(send: SendMail, deadLetters: string[] = []) {
  const worker = createNotificationWorker((event) => sendEventEmail(event, send), {
    connection,
    retryBaseMs: 1,
    onFailure: (event, _error, retrying) => {
      if (!retrying) deadLetters.push(event.id)
    },
  })
  workers.push(worker)
}

async function settled(jobId: string) {
  for (let waited = 0; waited < 10_000; waited += 20) {
    const state = await queue.getJobState(jobId)
    if (state === 'completed' || state === 'failed') return state
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error(`job ${jobId} vẫn chưa xong sau 10 giây`)
}

describe('order emails', () => {
  it('FR-NTF-02: emails the customer about the event, with a link and a Message-ID from the event id', async () => {
    const { event, order } = await placedEvent()
    const box = mailbox()

    await sendEventEmail(event, box.send)

    expect(box.sent).toEqual([
      expect.objectContaining({
        to: 'an@example.com',
        subject: `Stride đã nhận đơn ${order.code}`,
        messageId: `<${event.id}@localhost>`,
      }),
    ])
    expect(box.sent[0]?.text).toContain('Chào Nguyễn An,')
    expect(box.sent[0]?.text).toContain(`http://localhost:5173/tai-khoan/don-hang/${order.code}`)
  })

  it('FR-NTF-02: emails of one order go out in the order its events happened', async () => {
    const { event, order } = await placedEvent()
    const changes = (['CONFIRMED', 'SHIPPING'] as const).map((to) => ({
      id: randomUUID(),
      type: 'ORDER_STATUS_CHANGED' as const,
      orderId: order.id,
      payload: { from: 'PENDING' as const, to, reason: null },
    }))
    const subjects: string[] = []
    // Email đặt hàng gửi chậm: chạy song song thì các email sau vượt lên trước
    startWorker(async (message) => {
      if (message.subject.includes('nhận đơn'))
        await new Promise((resolve) => setTimeout(resolve, 200))
      subjects.push(message.subject)
    })

    await enqueueEvents([event, ...changes])

    expect(await settled(changes[1]?.id ?? '')).toBe('completed')
    expect(subjects.map((subject) => subject.replace(order.code, '…'))).toEqual([
      'Stride đã nhận đơn …',
      'Đơn … đã được xác nhận',
      'Đơn … đang được giao',
    ])
  })

  it('FR-NTF-05: stock alerts queue behind every other email', async () => {
    const { event } = await placedEvent()
    const alert = {
      id: randomUUID(),
      type: 'STOCK_ALERT_DUE' as const,
      orderId: null,
      payload: { userId: randomUUID(), skuId: randomUUID() },
    }

    await enqueueEvents([alert, event])

    expect((await queue.getJobs(['waiting'])).map((job) => job.id)).toEqual([event.id])
    expect((await queue.getJobs(['prioritized'])).map((job) => job.id)).toEqual([alert.id])
  })

  it('FR-NTF-03: an event queued twice is emailed once', async () => {
    const { event } = await placedEvent()
    const box = mailbox()
    startWorker(box.send)

    await enqueueEvents([event])
    expect(await settled(event.id)).toBe('completed')
    await enqueueEvents([event])

    expect(await queue.getJobCounts('waiting', 'active', 'delayed')).toEqual({
      waiting: 0,
      active: 0,
      delayed: 0,
    })
    expect(box.sent).toHaveLength(1)
  })

  it('FR-NTF-03: a failed send is retried and the customer still gets one email', async () => {
    const { event } = await placedEvent()
    const box = mailbox(2)
    startWorker(box.send)

    await enqueueEvents([event])

    expect(await settled(event.id)).toBe('completed')
    expect(box.calls()).toBe(3)
    expect(box.sent).toHaveLength(1)
  })

  it('FR-NTF-03: after 11 failed sends the job stays in the dead-letter set and is reported once', async () => {
    const { event } = await placedEvent()
    const box = mailbox(Number.POSITIVE_INFINITY)
    const deadLetters: string[] = []
    startWorker(box.send, deadLetters)

    await enqueueEvents([event])

    expect(await settled(event.id)).toBe('failed')
    expect(box.calls()).toBe(MAX_ATTEMPTS)
    expect(deadLetters).toEqual([event.id])
  })

  it('FR-NTF-03: a job BullMQ gives up on early is reported as dead too', async () => {
    const { event } = await placedEvent()
    const deadLetters: string[] = []
    // Như job treo quá số lần: BullMQ đánh hỏng hẳn khi mới thử một lần
    startWorker(async () => {
      throw new UnrecoverableError('job stalled more than allowable limit')
    }, deadLetters)

    await enqueueEvents([event])

    expect(await settled(event.id)).toBe('failed')
    expect(deadLetters).toEqual([event.id])
  })

  it('FR-NTF-04: with the SMTP server down, sending fails at once so the queue can retry', async () => {
    const message = { to: 'an@example.com', subject: 'x', text: 'x', html: 'x', messageId: '<x@y>' }

    await expect(sendMail(message)).rejects.toThrow()
  })
})
