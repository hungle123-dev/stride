import request from 'supertest'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'

// Ngưỡng nhỏ để chạm giới hạn trong vài request; đặt trước khi config được đọc
vi.hoisted(() => {
  process.env['RATE_LIMIT_PER_MINUTE'] = '2'
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('the per-IP limit', () => {
  it('FR-PAY-03: never turns a VNPay IPN away, while other calls are limited', async () => {
    const app = createApp()

    for (let call = 0; call < 3; call++) {
      const ipn = await request(app).get('/api/v1/payments/vnpay/ipn')
      expect([ipn.status, ipn.body.RspCode]).toEqual([200, '97'])
    }

    await request(app).get('/api/v1/categories')
    await request(app).get('/api/v1/categories')
    expect((await request(app).get('/api/v1/categories')).status).toBe(429)
  })
})
