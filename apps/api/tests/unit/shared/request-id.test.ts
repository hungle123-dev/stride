import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { requestId } from '../../../src/shared/http/request-id.ts'

const app = express()
app.use(requestId)
app.get('/', (req, res) => {
  res.json({ requestId: req.requestId })
})

describe('requestId', () => {
  it('NFR-09: reuses a safe X-Request-Id from the client', async () => {
    const res = await request(app).get('/').set('X-Request-Id', 'client-id.42')

    expect(res.headers['x-request-id']).toBe('client-id.42')
    expect(res.body.requestId).toBe('client-id.42')
  })

  it('NFR-09: generates an id when the client sends none', async () => {
    const res = await request(app).get('/')

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('NFR-09: replaces an id that is unsafe to log', async () => {
    const res = await request(app).get('/').set('X-Request-Id', 'bad id\twith spaces')

    expect(res.headers['x-request-id']).not.toContain(' ')
  })
})
