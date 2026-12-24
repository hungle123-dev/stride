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

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

interface Seed {
  slug: string
  categoryId: string
  sportIds: string[]
  stock?: number
  isActive?: boolean
  gender?: 'MEN' | 'WOMEN' | 'UNISEX'
}

async function product({ slug, categoryId, sportIds, stock = 5, isActive = true, gender }: Seed) {
  const { id } = await makeProduct({ slug, categoryId, isActive, ...(gender && { gender }) })
  for (const sportId of sportIds) await linkSport({ productId: id, sportId })
  await makeSku({ colorwayId: (await makeColorway({ productId: id })).id, stock })
}

const pairings = (query: string) => request(app).get(`/api/v1/products/pairings?${query}`)
const slugs = (res: request.Response) =>
  (res.body.data as { productSlug: string }[]).map((card) => card.productSlug)

describe('GET /api/v1/products/pairings', () => {
  it('FR-CART-08: suggests in-stock products of another category sharing a sport, most shared first', async () => {
    const [shoes, apparel] = [await makeCategory(), await makeCategory()]
    const [run, gym] = [(await makeSport()).id, (await makeSport()).id]
    const other = (await makeSport()).id
    await product({ slug: 'shoe', categoryId: shoes.id, sportIds: [run, gym] })
    await product({ slug: 'other-shoe', categoryId: shoes.id, sportIds: [run] })
    await product({ slug: 'one-sport', categoryId: apparel.id, sportIds: [run] })
    await product({ slug: 'two-sports', categoryId: apparel.id, sportIds: [run, gym] })
    await product({ slug: 'unrelated', categoryId: apparel.id, sportIds: [other] })
    await product({ slug: 'sold-out', categoryId: apparel.id, sportIds: [run], stock: 0 })
    await product({ slug: 'hidden', categoryId: apparel.id, sportIds: [run], isActive: false })

    const res = await pairings('for=shoe&limit=4')

    expect(res.status).toBe(200)
    expect(slugs(res)).toEqual(['two-sports', 'one-sport'])
    expect(res.body.data[0]).toMatchObject({ isSoldOut: false, price: expect.any(Number) })
  })

  it('FR-CART-08: returns two cards by default and none without a product to match', async () => {
    const [shoes, apparel] = [await makeCategory(), await makeCategory()]
    const run = (await makeSport()).id
    await product({ slug: 'shoe', categoryId: shoes.id, sportIds: [run] })
    for (const slug of ['a', 'b', 'c'])
      await product({ slug, categoryId: apparel.id, sportIds: [run] })

    expect(slugs(await pairings('for=shoe'))).toHaveLength(2)
    expect(slugs(await pairings(''))).toEqual([])
  })

  it('FR-CART-08: suggests only the gender of the chosen products, or unisex', async () => {
    const [shoes, apparel] = [await makeCategory(), await makeCategory()]
    const run = (await makeSport()).id
    const shared = { sportIds: [run] }
    await product({ ...shared, slug: 'men-shoe', categoryId: shoes.id, gender: 'MEN' })
    await product({ ...shared, slug: 'unisex-shoe', categoryId: shoes.id, gender: 'UNISEX' })
    for (const gender of ['MEN', 'WOMEN', 'UNISEX'] as const)
      await product({
        ...shared,
        slug: `${gender.toLowerCase()}-top`,
        categoryId: apparel.id,
        gender,
      })
    const suggested = async (chosen: string) =>
      slugs(await pairings(`for=${chosen}&limit=8`)).toSorted()

    expect(await suggested('men-shoe')).toEqual(['men-top', 'unisex-top'])
    expect(await suggested('men-shoe,unisex-shoe')).toEqual(['men-top', 'unisex-top'])
    expect(await suggested('unisex-shoe')).toEqual(['men-top', 'unisex-top', 'women-top'])
  })
})
