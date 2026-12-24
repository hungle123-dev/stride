import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { isDatabaseReady } from '../../../src/modules/health/services/health.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'

afterAll(async () => {
  await prisma.$disconnect()
})

describe('GET /readyz', () => {
  it('INF-03: answers 200 when PostgreSQL responds', async () => {
    const res = await request(createApp()).get('/readyz')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it('INF-03: reports not ready when the query exceeds the timeout', async () => {
    const neverAnswers = () => new Promise<never>(() => {})
    expect(await isDatabaseReady(10, neverAnswers)).toBe(false)
  })
})
