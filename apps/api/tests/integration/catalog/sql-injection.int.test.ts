import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

// 06-security, A03: mọi đầu vào đi qua tham số của câu lệnh, nên chuỗi SQL chỉ là dữ liệu.
const PAYLOADS = [
  "'; DROP TABLE products; --",
  "' OR '1'='1",
  "x' UNION SELECT slug FROM categories --",
]

describe('SQL injection', () => {
  it.each(PAYLOADS)('FR-CAT-06: treats the search term %s as plain text', async (payload) => {
    await makeColorway()

    const res = await request(app).get('/api/v1/products').query({ q: payload })

    expect(res.status).toBe(200)
    expect(res.body.data).toEqual([])
    expect(await prisma.product.count()).toBe(1)
  })

  it('FR-CAT-03: rejects SQL in list filters before it reaches the database', async () => {
    const res = await request(app).get('/api/v1/products').query({ category: PAYLOADS[0] })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
  })
})
