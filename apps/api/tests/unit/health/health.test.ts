import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { isDatabaseReady } from '../../../src/modules/health/services/health.service.ts'

vi.mock('../../../src/modules/health/services/health.service.ts', () => ({
  isDatabaseReady: vi.fn(),
}))

describe('health endpoints', () => {
  it('INF-03: GET /healthz answers 200 without touching the database', async () => {
    const res = await request(createApp()).get('/healthz')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
    expect(isDatabaseReady).not.toHaveBeenCalled()
  })

  it('INF-03: GET /readyz answers 503 when the database does not respond', async () => {
    vi.mocked(isDatabaseReady).mockResolvedValue(false)

    const res = await request(createApp()).get('/readyz')

    expect(res.status).toBe(503)
    expect(res.body.code).toBe('SERVICE_UNAVAILABLE')
  })

  it('INF-03: sets security headers from helmet', async () => {
    const res = await request(createApp()).get('/healthz')

    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-powered-by']).toBeUndefined()
  })
})
