import { Queue, Worker, type Job } from 'bullmq'
import { afterAll, describe, expect, it } from 'vitest'
import { config } from '../../../src/config.ts'
import { createRedisConnection } from '../../../src/shared/infra/redis.ts'

// Kiểm tra hạ tầng của INF-15: kết nối từ utils/redis.ts đủ cho BullMQ đẩy và nhận job.
// Yêu cầu nghiệp vụ (FR-NTF-*) có test riêng khi worker gửi email thật.
const connection = createRedisConnection(config.REDIS_URL, 'consumer')
const queue = new Queue('roundtrip', { connection })

afterAll(async () => {
  await queue.obliterate({ force: true })
  await queue.close()
  await connection.quit()
})

function processOne(): Promise<Job> {
  return new Promise((resolve) => {
    const worker = new Worker('roundtrip', async (job) => job.data, { connection })
    worker.on('completed', (job) => {
      void worker.close().then(() => resolve(job))
    })
  })
}

describe('BullMQ over Redis', () => {
  it('INF-15: keeps one job per jobId and delivers it to a worker', async () => {
    // jobId trùng thì BullMQ bỏ qua lần đẩy sau: nền cho việc relay outbox đẩy lại an toàn.
    await queue.add('ping', { hello: 'stride' }, { jobId: 'event-1' })
    await queue.add('ping', { hello: 'again' }, { jobId: 'event-1' })
    expect(await queue.getWaitingCount()).toBe(1)

    const job = await processOne()

    expect(job.id).toBe('event-1')
    expect(job.returnvalue).toEqual({ hello: 'stride' })
  })
})
