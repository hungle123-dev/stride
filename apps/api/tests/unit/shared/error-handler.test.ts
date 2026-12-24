import express from 'express'
import { pinoHttp } from 'pino-http'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { errorHandler, notFoundHandler } from '../../../src/shared/http/error-handler.ts'
import { requestId } from '../../../src/shared/http/request-id.ts'
import { AppError } from '../../../src/shared/infra/app-error.ts'
import { logger } from '../../../src/shared/infra/logger.ts'

function appThatThrows(error: unknown) {
  const app = express()
  app.use(requestId, pinoHttp({ logger }), express.json({ limit: '10b' }))
  app.post('/boom', () => {
    throw error
  })
  app.use(notFoundHandler, errorHandler)
  return app
}

describe('errorHandler', () => {
  it('INF-03: turns an unexpected error into 500 INTERNAL_ERROR without leaking details', async () => {
    const res = await request(appThatThrows(new Error('SELECT * FROM secret'))).post('/boom')

    expect(res.status).toBe(500)
    expect(res.type).toBe('application/problem+json')
    expect(res.body).toEqual({
      type: 'https://stride.local/errors/internal-error',
      title: 'Đã có lỗi xảy ra',
      status: 500,
      code: 'INTERNAL_ERROR',
      requestId: res.headers['x-request-id'],
    })
    expect(JSON.stringify(res.body)).not.toContain('secret')
  })

  it('INF-03: renders an AppError with its code, detail and errors', async () => {
    const error = new AppError('OUT_OF_STOCK', {
      detail: 'Size 42 chỉ còn 1.',
      errors: [{ skuId: 'a', requested: 2, available: 1 }],
    })

    const res = await request(appThatThrows(error)).post('/boom')

    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({
      type: 'https://stride.local/errors/out-of-stock',
      code: 'OUT_OF_STOCK',
      detail: 'Size 42 chỉ còn 1.',
      errors: [{ skuId: 'a', requested: 2, available: 1 }],
    })
  })

  it('INF-03: answers 400 VALIDATION_ERROR for malformed JSON', async () => {
    const res = await request(appThatThrows(new Error('unused')))
      .post('/boom')
      .set('Content-Type', 'application/json')
      .send('{"a":')

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
  })

  it('INF-03: answers 413 PAYLOAD_TOO_LARGE above the body limit', async () => {
    const res = await request(appThatThrows(new Error('unused')))
      .post('/boom')
      .send({ text: 'more than ten bytes' })

    expect(res.status).toBe(413)
    expect(res.body.code).toBe('PAYLOAD_TOO_LARGE')
  })

  it('INF-03: answers 404 NOT_FOUND as problem+json for an unknown route', async () => {
    const res = await request(appThatThrows(new Error('unused'))).get('/nope')

    expect(res.status).toBe(404)
    expect(res.type).toBe('application/problem+json')
    expect(res.body.code).toBe('NOT_FOUND')
  })
})
