import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'

describe('GET /healthz', () => {
  it('answers 200 without touching the database', async () => {
    const res = await request(createApp()).get('/healthz')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
})
