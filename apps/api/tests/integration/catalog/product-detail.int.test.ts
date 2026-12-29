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

async function makeShoe() {
  const shoes = await makeCategory({ name: 'Giày', slug: 'giay' })
  const running = await makeCategory({ name: 'Chạy bộ', slug: 'giay-chay-bo', parentId: shoes.id })
  const product = await makeProduct({
    name: 'Stride Pace',
    slug: 'stride-pace-men',
    categoryId: running.id,
    description: 'Giày chạy hằng ngày',
  })
  const sport = await makeSport({ name: 'Chạy bộ', slug: 'chay-bo' })
  await linkSport({ productId: product.id, sportId: sport.id })
  return product
}

describe('GET /api/v1/products/{slug}', () => {
  it('FR-CAT-07: returns active colorways with ordered images and size statuses', async () => {
    const product = await makeShoe()
    const second = await makeColorway({ productId: product.id, styleCode: 'SP-002', position: 1 })
    const first = await makeColorway({ productId: product.id, styleCode: 'SP-001', position: 0 })
    await makeColorway({ productId: product.id, styleCode: 'SP-OFF', isActive: false })
    await makeImage({ colorwayId: first.id, url: 'https://x.test/b.png', position: 2 })
    await makeImage({ colorwayId: first.id, url: 'https://x.test/a.png', position: 1 })
    await makeSku({ colorwayId: first.id, size: '43', sizeOrder: 430, stock: 9 })
    await makeSku({ colorwayId: first.id, size: '42', sizeOrder: 420, stock: 2 })
    await makeSku({ colorwayId: first.id, size: '41', sizeOrder: 410, stock: 0 })
    await makeSku({ colorwayId: second.id, size: '42', sizeOrder: 420, stock: 0 })

    const res = await request(app).get('/api/v1/products/stride-pace-men')

    expect(res.status).toBe(200)
    const detail = res.body
    expect(detail).toMatchObject({
      slug: 'stride-pace-men',
      description: 'Giày chạy hằng ngày',
      categoryPath: [
        { name: 'Giày', slug: 'giay' },
        { name: 'Chạy bộ', slug: 'giay-chay-bo' },
      ],
      sports: [{ name: 'Chạy bộ', slug: 'chay-bo' }],
    })
    expect(detail.colorways.map((c: { styleCode: string }) => c.styleCode)).toEqual([
      'SP-001',
      'SP-002',
    ])
    expect(detail.colorways[0].images.map((i: { url: string }) => i.url)).toEqual([
      'https://x.test/a.png',
      'https://x.test/b.png',
    ])
    expect(detail.colorways[0].sizes).toEqual([
      { skuId: expect.any(String), size: '41', stockStatus: 'OUT_OF_STOCK' },
      { skuId: expect.any(String), size: '42', stockStatus: 'LOW_STOCK' },
      { skuId: expect.any(String), size: '43', stockStatus: 'IN_STOCK' },
    ])
    expect(detail.colorways[1]).toMatchObject({ isSoldOut: true })
  })

  it('FR-DROP-02: flags a colorway with a drop that has not ended', async () => {
    const product = await makeShoe()
    const hours = (n: number) => new Date(Date.now() + n * 3_600_000)
    for (const [styleCode, endsAt] of [
      ['SP-001', hours(2)],
      ['SP-002', hours(-1)],
    ] as const) {
      const colorway = await makeColorway({ productId: product.id, styleCode })
      await prisma.drop.create({ data: { colorwayId: colorway.id, opensAt: hours(-2), endsAt } })
    }

    const res = await request(app).get('/api/v1/products/stride-pace-men')

    const flags = res.body.colorways.map((c: { hasDrop: boolean }) => c.hasDrop)
    expect(flags).toEqual([true, false])
  })

  it('FR-CAT-08: TC-CAT-05 the response has no stock field anywhere', async () => {
    const product = await makeShoe()
    const colorway = await makeColorway({ productId: product.id })
    await makeSku({ colorwayId: colorway.id, stock: 7 })

    const res = await request(app).get('/api/v1/products/stride-pace-men')

    expect(res.status).toBe(200)
    expect(res.text).not.toMatch(/"stock"/)
    expect(res.text).not.toMatch(/"version"/)
  })

  it('BR-13: answers 404 for a hidden product or one without active colorways', async () => {
    const hidden = await makeProduct({ slug: 'an-di', isActive: false })
    await makeColorway({ productId: hidden.id })
    const empty = await makeProduct({ slug: 'het-phoi-mau' })
    await makeColorway({ productId: empty.id, isActive: false })

    for (const slug of ['an-di', 'het-phoi-mau', 'khong-ton-tai']) {
      const res = await request(app).get(`/api/v1/products/${slug}`)
      expect(res.status).toBe(404)
      expect(res.body.code).toBe('NOT_FOUND')
    }
  })

  it('FR-CAT-07: answers 400 for a malformed slug', async () => {
    const res = await request(app).get('/api/v1/products/Gi%C3%A0y')

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
  })
})
