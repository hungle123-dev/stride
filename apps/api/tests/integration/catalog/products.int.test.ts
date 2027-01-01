import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  linkSport,
  makeCategory,
  makeColorway,
  makeImage,
  makeProduct,
  makeSku,
  makeSport,
} from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function orderedStyleCodes(query: string): Promise<string[]> {
  const res = await request(app).get(`/api/v1/products${query}`)
  expect(res.status).toBe(200)
  return (res.body.data as { styleCode: string }[]).map((card) => card.styleCode)
}

const styleCodes = async (query: string) => (await orderedStyleCodes(query)).toSorted()

describe('GET /api/v1/products', () => {
  it('FR-CAT-02: groups matching colors before paging and counts products in facets', async () => {
    const a = await makeProduct({ gender: 'MEN' })
    const b = await makeProduct({ gender: 'MEN' })
    await makeColorway({ productId: a.id, styleCode: 'A-BLK', colors: ['BLACK'], price: 100000 })
    await makeColorway({ productId: a.id, styleCode: 'A-RED', colors: ['RED'], price: 200000 })
    await makeColorway({ productId: b.id, styleCode: 'B-BLK', colors: ['BLACK'], price: 300000 })
    const query = '?group=product&sort=price_asc&limit=1'
    expect(await orderedStyleCodes(query)).toEqual(['A-BLK'])
    expect(await orderedStyleCodes(query + '&page=2')).toEqual(['B-BLK'])
    expect(await orderedStyleCodes('?group=product&color=RED')).toEqual(['A-RED'])
    const facets = await request(app).get('/api/v1/products/facets?group=product')
    expect(facets.body.total).toBe(2)
    expect(facets.body.gender).toContainEqual({ value: 'MEN', count: 2 })
  })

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
    await linkSport({ productId: product.id, sportId: running.id })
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

  it('FR-CAT-09: lists every colorway on sale with its first image, by position', async () => {
    const { id: productId } = await makeProduct()
    const second = await makeColorway({
      productId,
      styleCode: 'C-2',
      name: 'Xanh lá',
      price: 2_000_000,
      salePrice: 1_000_000,
      position: 1,
    })
    await makeSku({ colorwayId: second.id, stock: 1 })
    await makeColorway({ productId, styleCode: 'C-1', position: 0 })
    await makeColorway({ productId, styleCode: 'C-OFF', position: 2, isActive: false })
    await makeImage({ colorwayId: second.id, url: '/catalog/C-2.webp', position: 0 })

    const res = await request(app).get('/api/v1/products')

    expect(res.body.data[0].colorways).toMatchObject([
      { styleCode: 'C-1', image: null, isSoldOut: true, salePrice: null },
      {
        styleCode: 'C-2',
        colorwayName: 'Xanh lá',
        price: 2_000_000,
        salePrice: 1_000_000,
        discountPercent: 50,
        isSoldOut: false,
        image: { url: '/catalog/C-2.webp', alt: 'Ảnh sản phẩm' },
      },
    ])
    expect(await styleCodes('?q=c-2')).toEqual(['C-2'])
    expect(await styleCodes('?q=c-off')).toEqual([])
  })

  it('FR-CAT-04: TC-CAT-01 size filter skips a colorway whose size is out of stock', async () => {
    const inStock = await makeColorway({ styleCode: 'IN' })
    const soldOut = await makeColorway({ styleCode: 'OUT' })
    const otherSize = await makeColorway({ styleCode: 'OTHER' })
    await makeSku({ colorwayId: inStock.id, size: '42', stock: 1 })
    await makeSku({ colorwayId: soldOut.id, size: '42', stock: 0 })
    await makeSku({ colorwayId: soldOut.id, size: '43', stock: 9 })
    await makeSku({ colorwayId: otherSize.id, size: '44', stock: 9 })

    expect(await styleCodes('?size=42')).toEqual(['IN'])
    expect(await styleCodes('?size=42,44')).toEqual(['IN', 'OTHER'])
  })

  it('FR-CAT-05: featured puts a NULL featured_rank last', async () => {
    const day = (d: number) => new Date(`2026-11-${String(d).padStart(2, '0')}T00:00:00.000Z`)
    await makeColorway({ styleCode: 'PLAIN-NEW', releasedAt: day(20) })
    await makeColorway({ styleCode: 'RANK-2', featuredRank: 2, releasedAt: day(1) })
    await makeColorway({ styleCode: 'PLAIN-OLD', releasedAt: day(2) })
    await makeColorway({ styleCode: 'RANK-1', featuredRank: 1, releasedAt: day(3) })

    expect(await orderedStyleCodes('')).toEqual(['RANK-1', 'RANK-2', 'PLAIN-NEW', 'PLAIN-OLD'])
    expect(await orderedStyleCodes('?sort=newest')).toEqual([
      'PLAIN-NEW',
      'RANK-1',
      'PLAIN-OLD',
      'RANK-2',
    ])
  })

  it('FR-CAT-05: sorts by the sale price when there is one', async () => {
    await makeColorway({ styleCode: 'A', price: 3_000_000, salePrice: 1_000_000 })
    await makeColorway({ styleCode: 'B', price: 2_000_000 })
    await makeColorway({ styleCode: 'C', price: 1_500_000 })

    expect(await orderedStyleCodes('?sort=price_asc')).toEqual(['A', 'C', 'B'])
    expect(await orderedStyleCodes('?sort=price_desc')).toEqual(['B', 'C', 'A'])
  })

  it('FR-CAT-06: TC-CAT-04 search ignores case and Vietnamese accents', async () => {
    const trail = await makeProduct({ name: 'Giày Chạy Địa Hình Ridge' })
    await makeColorway({ productId: trail.id, styleCode: 'TRAIL' })
    await makeColorway({ styleCode: 'TEE', name: 'Đỏ Cam' })
    await makeColorway({ styleCode: 'OTHER', name: 'Xanh' })

    expect(await styleCodes('?q=giay%20chay')).toEqual(['TRAIL'])
    expect(await styleCodes('?q=DIA%20HINH')).toEqual(['TRAIL'])
    // Khớp cả tên phối màu
    expect(await styleCodes('?q=do%20cam')).toEqual(['TEE'])
  })

  it('FR-CAT-06: every word must match, in any order, across name, color and category', async () => {
    const shoes = await makeCategory({ name: 'Giày' })
    const running = await makeCategory({ name: 'Chạy bộ', parentId: shoes.id })
    const tops = await makeCategory({ name: 'Áo' })
    const runner = await makeProduct({ name: 'Stride Pace Runner', categoryId: running.id })
    const tee = await makeProduct({ name: 'Stride Cổ Cao', categoryId: tops.id, gender: 'WOMEN' })
    await makeColorway({ productId: runner.id, styleCode: 'RUN-BLK', name: 'Đen/Trắng' })
    await makeColorway({ productId: tee.id, styleCode: 'TEE-RED', name: 'Đỏ' })

    expect(await styleCodes('?q=giay%20chay%20bo')).toEqual(['RUN-BLK'])
    expect(await styleCodes('?q=runner%20%C4%91en')).toEqual(['RUN-BLK'])
    expect(await styleCodes('?q=trang%20giay')).toEqual(['RUN-BLK'])
    expect(await styleCodes('?q=run-blk')).toEqual(['RUN-BLK'])
    expect(await styleCodes('?q=ao%20n%E1%BB%AF')).toEqual(['TEE-RED'])
    expect(await styleCodes('?q=runner%20do')).toEqual([])
    expect(await styleCodes('?q=//')).toEqual([])
  })

  it('FR-CAT-06: a word matches from the start of a word, so "ao" skips "cao"', async () => {
    const tops = await makeCategory({ name: 'Áo' })
    const tee = await makeProduct({ name: 'Basic Tee', categoryId: tops.id })
    const boot = await makeProduct({ name: 'Giày Cổ Cao' })
    await makeColorway({ productId: tee.id, styleCode: 'TEE' })
    await makeColorway({ productId: boot.id, styleCode: 'BOOT' })

    expect(await styleCodes('?q=%C3%A1o')).toEqual(['TEE'])
  })

  it('FR-CAT-06: a group name of several words only matches when typed in full', async () => {
    const clothes = await makeCategory({ name: 'Quần áo', slug: 'quan-ao' })
    const shorts = await makeCategory({ name: 'Quần short', parentId: clothes.id })
    const tops = await makeCategory({ name: 'Áo', parentId: clothes.id })
    const short = await makeProduct({ name: 'Run', categoryId: shorts.id })
    const tee = await makeProduct({ name: 'Basic', categoryId: tops.id })
    await makeColorway({ productId: short.id, styleCode: 'SHORT' })
    await makeColorway({ productId: tee.id, styleCode: 'TEE' })

    expect(await styleCodes('?q=%C3%A1o')).toEqual(['TEE'])
    expect(await styleCodes('?q=qu%E1%BA%A7n')).toEqual(['SHORT'])
    expect(await styleCodes('?q=qu%E1%BA%A7n%20%C3%A1o')).toEqual(['SHORT', 'TEE'])
  })

  it('FR-CAT-06: search follows renamed products and categories', async () => {
    const parent = await makeCategory({ name: 'Giày' })
    const child = await makeCategory({ name: 'Bóng rổ', parentId: parent.id })
    const product = await makeProduct({ name: 'Court', categoryId: child.id })
    await makeColorway({ productId: product.id, styleCode: 'C-1' })

    await prisma.product.update({ where: { id: product.id }, data: { name: 'Sân Đấu' } })
    await prisma.category.update({ where: { id: parent.id }, data: { name: 'Dép' } })

    expect(await styleCodes('?q=san%20dau%20dep')).toEqual(['C-1'])
    expect(await styleCodes('?q=giay')).toEqual([])
  })

  it('FR-CAT-06: treats % and _ in the search term literally', async () => {
    await makeColorway({ styleCode: 'PCT', name: 'Giảm 50% đen' })
    await makeColorway({ styleCode: 'PLAIN', name: 'Giảm 500 đen' })

    expect(await styleCodes('?q=50%25')).toEqual(['PCT'])
    expect(await styleCodes('?q=__')).toEqual([])
  })
})
