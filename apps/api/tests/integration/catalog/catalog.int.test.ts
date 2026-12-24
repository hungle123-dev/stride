import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeCategory, makeColorway, makeProduct } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('GET /api/v1/categories', () => {
  it('FR-CAT-01: returns the tree in position order, empty categories included', async () => {
    const shoes = await makeCategory({ name: 'Giày', slug: 'giay', position: 1 })
    const apparel = await makeCategory({ name: 'Quần áo', slug: 'quan-ao', position: 0 })
    const running = await makeCategory({
      name: 'Chạy bộ',
      slug: 'giay-chay-bo',
      parentId: shoes.id,
      position: 1,
    })
    await makeCategory({
      name: 'Lifestyle',
      slug: 'giay-lifestyle',
      parentId: shoes.id,
      position: 0,
    })
    await makeColorway({ productId: (await makeProduct({ categoryId: running.id })).id })

    const res = await request(app).get('/api/v1/categories')

    expect(res.status).toBe(200)
    expect(res.body.data).toEqual([
      { id: apparel.id, name: 'Quần áo', slug: 'quan-ao', children: [] },
      {
        id: shoes.id,
        name: 'Giày',
        slug: 'giay',
        children: [
          { id: expect.any(String), name: 'Lifestyle', slug: 'giay-lifestyle', children: [] },
          { id: running.id, name: 'Chạy bộ', slug: 'giay-chay-bo', children: [] },
        ],
      },
    ])
  })
})

describe('GET /api/v1/sports', () => {
  it('FR-CAT-01: lists sports in position order', async () => {
    await prisma.sport.createMany({
      data: [
        { name: 'Yoga', slug: 'yoga', position: 2 },
        { name: 'Chạy bộ', slug: 'chay-bo', position: 1 },
      ],
    })

    const res = await request(app).get('/api/v1/sports')

    expect(res.status).toBe(200)
    expect(res.body.data).toEqual([
      { id: expect.any(String), name: 'Chạy bộ', slug: 'chay-bo' },
      { id: expect.any(String), name: 'Yoga', slug: 'yoga' },
    ])
  })
})
