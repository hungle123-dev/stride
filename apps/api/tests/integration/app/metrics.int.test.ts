import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { outboxLagSeconds } from '../../../src/modules/notification/services/outbox.service.ts'
import {
  httpRequestDuration,
  ordersPlaced,
  problemResponses,
  registerWorkerMetrics,
  startMetricsServer,
} from '../../../src/shared/infra/metrics.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeAddress,
  makeCartItem,
  makeColorway,
  makeOrder,
  makeOutboxEvent,
  makeProduct,
  makeSku,
  makeUser,
} from '../../support/factories.ts'

const app = createApp()
const NOW = new Date('2026-12-23T10:00:00Z')
const metricsServer = startMetricsServer(0, '127.0.0.1')
// Hàng đợi giả: test này kiểm cách phơi số liệu; đếm job thật là việc của BullMQ
let queueJobs: () => Promise<Record<string, number>> = () =>
  Promise.resolve({ waiting: 3, failed: 1 })
registerWorkerMetrics({
  queueJobs: () => queueJobs(),
  outboxLagSeconds: () => outboxLagSeconds(NOW),
})

beforeEach(resetDatabase)
afterAll(async () => {
  metricsServer.close()
  await prisma.$disconnect()
})

async function scrape(): Promise<string> {
  const { port } = metricsServer.address() as AddressInfo
  const res = await fetch(`http://127.0.0.1:${port}/metrics`)
  expect(res.status).toBe(200)
  return res.text()
}

async function sampleValue(
  metric: { get: () => Promise<{ values: { labels: object; value: number }[] }> },
  labels: Record<string, string>,
  name?: string,
): Promise<number> {
  const { values } = await metric.get()
  const sample = values.find(
    (value) =>
      (name === undefined || ('metricName' in value && value.metricName === name)) &&
      Object.entries(labels).every(([key, want]) => (value.labels as never)[key] === want),
  )
  return sample?.value ?? 0
}

/** Khách có giỏ một SKU còn `stock` đôi; trả hàm đặt cả giỏ. */
async function customerWithCart(stock: number) {
  const user = await makeUser()
  const address = await makeAddress({ userId: user.id })
  const product = await makeProduct()
  const colorway = await makeColorway({ productId: product.id, price: 1_000_000 })
  const sku = await makeSku({ colorwayId: colorway.id, stock: Math.max(stock, 1) })
  await makeCartItem({ userId: user.id, skuId: sku.id, quantity: 1 })
  if (stock === 0) await prisma.sku.update({ where: { id: sku.id }, data: { stock: 0 } })
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  return (key: string) =>
    request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key)
      .send({ addressId: address.id, expectedTotal: 1_030_000 })
}

describe('metrics (NFR-13)', () => {
  it('NFR-13: labels response time by route template, not by the real URL', async () => {
    await request(app).get('/api/v1/orders/STR-261223-ABCDEF').expect(401)
    await request(app).get('/api/v1/no-such-thing/123').expect(404)

    const labels = { method: 'GET', status: '401', route: '/api/v1/orders/:code' }
    expect(
      await sampleValue(httpRequestDuration, labels, 'http_request_duration_seconds_count'),
    ).toBe(1)
    const text = await scrape()
    expect(text).toContain('route="unmatched"')
    expect(text).not.toContain('STR-261223-ABCDEF')
    expect(text).not.toContain('no-such-thing')
  })

  it('NFR-13: counts new orders once and OUT_OF_STOCK refusals by code', async () => {
    const placed = await sampleValue(ordersPlaced, { payment_method: 'COD' })
    const refused = await sampleValue(problemResponses, { code: 'OUT_OF_STOCK' })

    const order = await customerWithCart(5)
    await order('metrics-key-1').expect(201)
    // Gửi lại cùng key trả đơn cũ, không phải đơn mới
    await order('metrics-key-1').expect(200)
    await (await customerWithCart(0))('metrics-key-2').expect(409)

    expect(await sampleValue(ordersPlaced, { payment_method: 'COD' })).toBe(placed + 1)
    expect(await sampleValue(problemResponses, { code: 'OUT_OF_STOCK' })).toBe(refused + 1)
  })

  it('NFR-13: reports queue depth and the age of the oldest undispatched outbox event', async () => {
    const { id: orderId } = await makeOrder()
    await makeOutboxEvent({ orderId, createdAt: new Date(NOW.getTime() - 90_000) })
    await makeOutboxEvent({ orderId, createdAt: new Date(NOW.getTime() - 10_000) })
    await makeOutboxEvent({
      orderId,
      createdAt: new Date(NOW.getTime() - 600_000),
      dispatchedAt: NOW,
    })

    const text = await scrape()

    expect(text).toContain('outbox_lag_seconds 90')
    expect(text).toContain('queue_jobs{queue="notifications",state="waiting"} 3')
    expect(text).toContain('queue_jobs{queue="notifications",state="failed"} 1')
  })

  it('NFR-13: still serves the other metrics when the queue cannot be read', async () => {
    queueJobs = () => Promise.reject(new Error('redis down'))

    const text = await scrape()

    expect(text).not.toContain('queue_jobs{')
    expect(text).toContain('outbox_lag_seconds 0')
    expect(text).toContain('process_cpu_seconds_total')
  })

  it('NFR-13: keeps /metrics off the public API port', async () => {
    const res = await request(app).get('/metrics')

    expect(res.status).toBe(404)
    expect(res.text).not.toContain('http_request_duration_seconds')
  })
})
