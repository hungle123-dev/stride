import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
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

/** Một kho nhỏ đủ loại hàng; `rank` là độ nổi bật, số nhỏ đứng trước. */
async function makeShop(): Promise<void> {
  const shoes = await makeCategory({ name: 'Giày' })
  const clothes = await makeCategory({ name: 'Quần áo', slug: 'quan-ao' })
  const extras = await makeCategory({ name: 'Phụ kiện', slug: 'phu-kien' })
  const under = async (parentId: string, name: string) =>
    (await makeCategory({ name, parentId })).id
  const running = await under(shoes.id, 'Chạy bộ')
  const football = await under(shoes.id, 'Bóng đá')
  const training = await under(shoes.id, 'Tập luyện')
  const tops = await under(clothes.id, 'Áo')
  const shorts = await under(clothes.id, 'Quần short')
  const bags = await under(extras.id, 'Balo & túi')
  const items = [
    [running, 'Stride AirFlow', 'FLOW', 'Tím/Đen', 1],
    [football, 'Stride Striker FG', 'STRIKER', 'Đỏ/Đen', 2],
    [training, 'Stride Court Ace', 'COURT', 'Trắng', 3],
    [tops, 'Áo thun Stride Dri-Fit', 'TEE', 'Xanh navy', 4],
    [tops, 'Áo ba lỗ Stride Tank', 'TANK', 'Trắng', 5],
    [shorts, 'Quần short Stride Run', 'SHORT', 'Đen', 6],
    [bags, 'Túi trống Stride Duffel', 'DUFFEL', 'Nâu đất', 7],
    [bags, 'Balo Stride Commuter', 'BALO', 'Nâu đất', 8],
  ] as const
  for (const [categoryId, name, styleCode, color, featuredRank] of items) {
    const product = await makeProduct({ categoryId, name })
    await makeColorway({ productId: product.id, styleCode, name: color, featuredRank })
  }
}

async function search(q: string, query: Record<string, string> = {}): Promise<string[]> {
  const res = await request(app)
    .get('/api/v1/products')
    .query({ q, ...query })
  expect(res.status).toBe(200)
  const facets = await request(app).get('/api/v1/products/facets').query({ q })
  expect(facets.body.total).toBe(res.body.meta.total)
  return (res.body.data as { styleCode: string }[]).map((card) => card.styleCode)
}

const productOf = async (styleCode: string) =>
  (await prisma.colorway.findUniqueOrThrow({ where: { styleCode } })).productId

beforeEach(async () => {
  await resetDatabase()
  await makeShop()
})
afterAll(async () => {
  await prisma.$disconnect()
})

describe('GET /api/v1/products?q=', () => {
  it.each([
    ['quần đùi', ['SHORT']],
    ['áo phông', ['TEE']],
    ['ba lô', ['BALO', 'DUFFEL']],
    ['áo ba lỗ', ['TANK']],
    ['giày màu đen', ['FLOW', 'STRIKER']],
    ['quần áo', ['TEE', 'TANK', 'SHORT']],
    ['phụ kiện', ['DUFFEL', 'BALO']],
  ])('FR-CAT-06: TC-CAT-04 understands "%s"', async (q, expected) => {
    expect(await search(q)).toEqual(expected)
  })

  it.each([
    ['stiker', ['STRIKER']],
    ['strikker', ['STRIKER']],
    ['air flow', ['FLOW']],
    ['comuter', ['BALO']],
    // Hiệu không bán, từ ngắn, mã sai: không đoán bừa
    ['airmax', []],
    ['puma', []],
    ['dan', []],
    ['striekr', []],
    ['saf-009', []],
  ])('FR-CAT-06: TC-CAT-04 tolerates the typo in "%s" without guessing', async (q, expected) => {
    expect(await search(q)).toEqual(expected)
  })

  it('FR-CAT-06: a word the shop knows never brings look-alikes', async () => {
    await makeColorway({ styleCode: 'STRIPER', name: 'Striper', featuredRank: 0 })

    expect(await search('striker')).toEqual(['STRIKER'])
  })

  it('FR-CAT-06: FR-CAT-04 "size 42" keeps only colorways with that size in stock', async () => {
    const [flow, striker] = await Promise.all(
      ['FLOW', 'STRIKER'].map((styleCode) =>
        prisma.colorway.findUniqueOrThrow({ where: { styleCode } }),
      ),
    )
    await makeSku({ colorwayId: flow!.id, size: '42', stock: 1 })
    await makeSku({ colorwayId: striker!.id, size: '42', stock: 0 })

    expect(await search('giày size 42')).toEqual(['FLOW'])
  })

  it('FR-CAT-06: BR-02 reads the price in the search against the selling price', async () => {
    await prisma.colorway.update({ where: { styleCode: 'TEE' }, data: { salePrice: 450_000 } })

    expect(await search('áo dưới 500k')).toEqual(['TEE'])
    expect(await search('áo trên 500k')).toEqual(['TANK'])
  })

  it('FR-CAT-06: a gender in the search also brings unisex products, after the exact ones', async () => {
    const [tee, tank] = [await productOf('TEE'), await productOf('TANK')]
    await prisma.product.update({ where: { id: tee }, data: { gender: 'UNISEX' } })
    await prisma.product.update({ where: { id: tank }, data: { gender: 'WOMEN' } })

    expect(await search('áo nữ')).toEqual(['TANK', 'TEE'])
    expect(await search('áo nam')).toEqual(['TEE'])
    expect(await search('áo trẻ em')).toEqual([])
  })

  it('FR-CAT-06: finds products by sport and follows changes of sport', async () => {
    const tennis = await makeSport({ name: 'Tennis' })
    const productId = await productOf('COURT')
    expect(await search('giày tennis')).toEqual([])

    await linkSport({ productId, sportId: tennis.id })
    expect(await search('giày tennis')).toEqual(['COURT'])

    await prisma.sport.update({ where: { id: tennis.id }, data: { name: 'Quần vợt' } })
    expect(await search('giày vợt')).toEqual(['COURT'])

    await prisma.productSport.deleteMany({ where: { productId } })
    expect(await search('giày vợt')).toEqual([])
  })

  it('FR-CAT-05: ranks name matches first, unless the shopper picks a sort', async () => {
    await prisma.colorway.update({ where: { styleCode: 'DUFFEL' }, data: { price: 100_000 } })

    expect(await search('balo')).toEqual(['BALO', 'DUFFEL'])
    expect(await search('balo', { sort: 'price_asc' })).toEqual(['DUFFEL', 'BALO'])
  })
})
