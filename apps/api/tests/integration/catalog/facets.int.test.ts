import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  linkSport,
  makeCategory,
  makeColorway,
  makeProduct,
  makeSku,
  makeSport,
} from '../../support/factories.ts'

const app = createApp()

type Facet = { value?: string; slug?: string; count: number }
type Facets = Record<'gender' | 'category' | 'sport' | 'size' | 'color', Facet[]> & {
  total: number
  onSale: number
  price: { min: number; max: number } | null
}

// Chỉ đọc nên dựng dữ liệu một lần cho cả file
beforeAll(async () => {
  await resetDatabase()
  const shoes = await makeCategory({ slug: 'giay' })
  const running = await makeCategory({ slug: 'giay-chay-bo', parentId: shoes.id })
  const socks = await makeCategory({ slug: 'tat' })
  const sport = await makeSport({ slug: 'chay-bo' })
  const specs = [
    {
      cat: running.id,
      gender: 'MEN',
      colors: ['BLACK'],
      price: 2_000_000,
      sale: 1_500_000,
      size: '42',
    },
    {
      cat: running.id,
      gender: 'WOMEN',
      colors: ['BLACK', 'WHITE'],
      price: 1_800_000,
      sale: null,
      size: '38',
    },
    { cat: shoes.id, gender: 'MEN', colors: ['RED'], price: 3_000_000, sale: null, size: '42' },
    {
      cat: socks.id,
      gender: 'UNISEX',
      colors: ['WHITE'],
      price: 200_000,
      sale: 150_000,
      size: 'M',
    },
    { cat: socks.id, gender: 'MEN', colors: ['BLACK'], price: 250_000, sale: null, size: 'L' },
  ] as const
  for (const [i, spec] of specs.entries()) {
    const product = await makeProduct({ categoryId: spec.cat, gender: spec.gender })
    if (i < 2) await linkSport({ productId: product.id, sportId: sport.id })
    const colorway = await makeColorway({
      productId: product.id,
      colors: [...spec.colors],
      price: spec.price,
      salePrice: spec.sale,
    })
    await makeSku({ colorwayId: colorway.id, size: spec.size, stock: 3 })
    await makeSku({ colorwayId: colorway.id, size: '99', stock: 0 })
  }
})
afterAll(async () => {
  await prisma.$disconnect()
})

async function facets(query: Record<string, string>): Promise<Facets> {
  const res = await request(app).get('/api/v1/products/facets').query(query)
  expect(res.status).toBe(200)
  return res.body
}

async function total(query: Record<string, string>): Promise<number> {
  const res = await request(app).get('/api/v1/products').query(query)
  expect(res.status).toBe(200)
  return res.body.meta.total
}

describe('GET /api/v1/products/facets', () => {
  const CURRENT: Record<string, string>[] = [
    {},
    { gender: 'MEN' },
    { gender: 'MEN', color: 'BLACK' },
    { category: 'giay' },
  ]

  it.each(CURRENT)(
    'FR-CAT-03: every count equals the listing total when that value is chosen (%o)',
    async (current: Record<string, string>) => {
      const data = await facets(current)
      expect(data.total).toBe(await total(current))
      for (const dimension of ['gender', 'category', 'sport', 'size', 'color'] as const) {
        for (const facet of data[dimension]) {
          const value = facet.slug ?? facet.value ?? ''
          expect(facet.count, `${dimension}=${value}`).toBe(
            await total({ ...current, [dimension]: value }),
          )
        }
      }
      expect(data.onSale).toBe(await total({ ...current, onSale: 'true' }))
    },
  )

  it('FR-CAT-04: counts only sizes that are in stock', async () => {
    const data = await facets({})
    expect(data.size.map((f) => f.value)).not.toContain('99')
  })

  it('FR-CAT-02: rolls child categories up into the parent', async () => {
    const data = await facets({})
    expect(data.category).toEqual([
      { slug: 'giay', name: expect.any(String), count: 3 },
      { slug: 'giay-chay-bo', name: expect.any(String), count: 2 },
      { slug: 'tat', name: expect.any(String), count: 2 },
    ])
  })

  it('BR-02: the price range uses the sale price and ignores the price filter', async () => {
    expect((await facets({ maxPrice: '300000' })).price).toEqual({ min: 150_000, max: 3_000_000 })
    expect((await facets({ q: 'khong co' })).price).toBeNull()
  })

  it('FR-CAT-03: validates the filters like the listing does', async () => {
    const res = await request(app).get('/api/v1/products/facets').query({ page: '2' })
    expect(res.status).toBe(400)
  })
})
