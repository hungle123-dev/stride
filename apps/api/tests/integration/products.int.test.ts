import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { resetDatabase } from '../support/database.ts'
import {
  makeCategory,
  makeColorway,
  makeImage,
  makeProduct,
  makeSport,
} from '../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function styleCodes(query: string): Promise<string[]> {
  const res = await request(app).get(`/api/v1/products${query}`)
  expect(res.status).toBe(200)
  return (res.body.data as { styleCode: string }[]).map((card) => card.styleCode).sort()
}

describe('GET /api/v1/products', () => {
  it('FR-CAT-03: TC-CAT-02 combines values with OR and filters with AND', async () => {
    const men = await makeProduct({ gender: 'MEN' })
    const women = await makeProduct({ gender: 'WOMEN' })
    await makeColorway({ productId: men.id, styleCode: 'M-BLK', colors: ['BLACK'] })
    await makeColorway({ productId: men.id, styleCode: 'M-WHT', colors: ['WHITE', 'RED'] })
    await makeColorway({ productId: men.id, styleCode: 'M-RED', colors: ['RED'] })
    await makeColorway({ productId: women.id, styleCode: 'W-BLK', colors: ['BLACK'] })

    expect(await styleCodes('?color=BLACK,WHITE&gender=MEN')).toEqual(['M-BLK', 'M-WHT'])
    expect(await styleCodes('?color=BLACK&color=WHITE&gender=MEN')).toEqual(['M-BLK', 'M-WHT'])
  })

  it('FR-CAT-03: TC-CAT-03 filters price on the sale price, not the list price', async () => {
    await makeColorway({ styleCode: 'SALE', price: 3_000_000, salePrice: 1_500_000 })
    await makeColorway({ styleCode: 'FULL', price: 2_500_000 })

    expect(await styleCodes('?maxPrice=2000000')).toEqual(['SALE'])
    expect(await styleCodes('?minPrice=2000000')).toEqual(['FULL'])
    expect(await styleCodes('?onSale=true')).toEqual(['SALE'])
    expect(await styleCodes('?onSale=false')).toEqual(['FULL'])
  })

  it('FR-CAT-02: TC-CAT-06 includes products of every child category', async () => {
    const shoes = await makeCategory({ slug: 'giay' })
    const running = await makeCategory({ slug: 'giay-chay-bo', parentId: shoes.id })
    const trail = await makeCategory({ slug: 'giay-trail', parentId: running.id })
    const apparel = await makeCategory({ slug: 'quan-ao' })
    for (const [categoryId, styleCode] of [
      [shoes.id, 'SHOE'],
      [running.id, 'RUN'],
      [trail.id, 'TRAIL'],
      [apparel.id, 'TEE'],
    ] as const) {
      await makeColorway({ styleCode, productId: (await makeProduct({ categoryId })).id })
    }

    expect(await styleCodes('?category=giay')).toEqual(['RUN', 'SHOE', 'TRAIL'])
    expect(await styleCodes('?category=giay-chay-bo')).toEqual(['RUN', 'TRAIL'])
    expect(await styleCodes('?category=khong-co')).toEqual([])
  })

  it('FR-CAT-03: filters by sport', async () => {
    const running = await makeSport({ slug: 'chay-bo' })
    const product = await makeProduct()
    await prisma.productSport.create({ data: { productId: product.id, sportId: running.id } })
    await makeColorway({ productId: product.id, styleCode: 'RUN' })
    await makeColorway({ styleCode: 'OTHER' })

    expect(await styleCodes('?sport=chay-bo')).toEqual(['RUN'])
  })

  it('BR-13: hides inactive products and colorways', async () => {
    await makeColorway({ styleCode: 'ON' })
    await makeColorway({ styleCode: 'OFF', isActive: false })
    await makeColorway({
      styleCode: 'HIDDEN',
      productId: (await makeProduct({ isActive: false })).id,
    })

    expect(await styleCodes('')).toEqual(['ON'])
  })

  it('FR-CAT-05: paginates and reports the total', async () => {
    for (let i = 1; i <= 5; i++) {
      await makeColorway({ styleCode: `P-${i}`, featuredRank: i })
    }

    const res = await request(app).get('/api/v1/products?limit=2&page=3')

    expect(res.body.meta).toEqual({ page: 3, limit: 2, total: 5, totalPages: 3 })
    expect(res.body.data.map((c: { styleCode: string }) => c.styleCode)).toEqual(['P-5'])
  })

  it('FR-CAT-05: answers 400 for limit=100', async () => {
    const res = await request(app).get('/api/v1/products?limit=100')

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
  })

  it('FR-CAT-09: returns card fields with the first image and colorway count', async () => {
    const product = await makeProduct({ name: 'Stride Pace', slug: 'stride-pace-men' })
    // Phát hành đã lâu để không có nhãn NEW, kết quả không phụ thuộc ngày chạy test
    const colorway = await makeColorway({
      productId: product.id,
      styleCode: 'SP-001',
      releasedAt: new Date('2025-01-01T00:00:00.000Z'),
    })
    await makeColorway({ productId: product.id, styleCode: 'SP-002', isActive: false })
    await makeImage({ colorwayId: colorway.id, url: 'https://x.test/2.png', position: 2 })
    await makeImage({ colorwayId: colorway.id, url: 'https://x.test/1.png', position: 1 })

    const res = await request(app).get('/api/v1/products')

    expect(res.body.data).toEqual([
      expect.objectContaining({
        productSlug: 'stride-pace-men',
        styleCode: 'SP-001',
        image: { url: 'https://x.test/1.png', alt: 'Ảnh sản phẩm' },
        colorwayCount: 1,
        isSoldOut: true,
        badges: ['SOLD_OUT'],
      }),
    ])
    expect(res.body.data[0]).not.toHaveProperty('stock')
  })
})
