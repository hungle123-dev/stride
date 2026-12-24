import express from 'express'
import { pinoHttp } from 'pino-http'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { errorHandler } from '../../../src/shared/http/error-handler.ts'
import { ipRateLimit } from '../../../src/shared/http/ip-rate-limit.ts'
import { requestId } from '../../../src/shared/http/request-id.ts'
import { createLogger } from '../../../src/shared/infra/logger.ts'
import { retryAfterSeconds } from '../../../src/shared/models/rate-limit.ts'

function appWithClock(clock: { now: Date }) {
  return (
    express()
      .set('trust proxy', 1)
      .use(requestId)
      // errorHandler ghi log qua req.log như app thật
      .use(pinoHttp({ logger: createLogger(undefined, 'silent') }))
      .use(ipRateLimit({ max: 3, windowMs: 60_000 }, () => clock.now))
      .get('/', (_req, res) => {
        res.json({ ok: true })
      })
      .use(errorHandler)
  )
}

const from = (app: express.Express, ip: string) => request(app).get('/').set('X-Forwarded-For', ip)

describe('ipRateLimit', () => {
  it('AUTH-06: answers 429 with Retry-After once an IP goes over the limit', async () => {
    const clock = { now: new Date('2026-12-22T10:00:00.000Z') }
    const app = appWithClock(clock)
    for (let i = 0; i < 3; i += 1) expect((await from(app, '203.0.113.1')).status).toBe(200)

    clock.now = new Date('2026-12-22T10:00:20.000Z')
    const blocked = await from(app, '203.0.113.1')

    expect(blocked.status).toBe(429)
    expect(blocked.body.code).toBe('TOO_MANY_REQUESTS')
    expect(blocked.headers['retry-after']).toBe('40')
    expect((await from(app, '198.51.100.2')).status).toBe(200)
  })

  it('AUTH-06: starts a new window once the old one is over', async () => {
    const clock = { now: new Date('2026-12-22T10:00:00.000Z') }
    const app = appWithClock(clock)
    for (let i = 0; i < 4; i += 1) await from(app, '203.0.113.1')

    clock.now = new Date('2026-12-22T10:01:00.000Z')

    expect((await from(app, '203.0.113.1')).status).toBe(200)
  })
})

describe('retryAfterSeconds', () => {
  it('AUTH-06: rounds up and never answers less than one second', () => {
    const start = new Date('2026-12-22T10:00:00.000Z')

    expect(retryAfterSeconds(start, 60_000, new Date('2026-12-22T10:00:00.500Z'))).toBe(60)
    expect(retryAfterSeconds(start, 60_000, new Date('2026-12-22T10:01:00.000Z'))).toBe(1)
  })
})
