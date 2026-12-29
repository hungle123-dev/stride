import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('Cache-Control', () => {
  it('NFR-10: responses may not be stored unless a route opens them up', async () => {
    for (const path of ['/api/v1/me', '/api/v1/orders', '/api/v1/khong-co'])
      expect((await request(app).get(path)).headers['cache-control']).toBe('private, no-store')
  })

  it('NFR-14: catalog responses are public but revalidated, on a miss and on a hit', async () => {
    for (let time = 0; time < 2; time++) {
      const response = await request(app).get('/api/v1/categories')

      expect(response.headers['cache-control']).toBe('public, no-cache')
      expect(response.headers['x-accel-expires']).toBe('2')
    }
    const failed = await request(app).get('/api/v1/products/khong-co')
    expect(failed.headers['cache-control']).toBe('private, no-store')
  })
})
