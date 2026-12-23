import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'
import { MAX_FAVORITES } from '../../src/services/favorite.service.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { signAccessToken } from '../../src/utils/tokens.ts'
import { resetDatabase } from '../support/database.ts'
import {
  makeCategory,
  makeColorway,
  makeFavorite,
  makeProduct,
  makeUser,
} from '../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signedIn() {
  const user = await makeUser()
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  const auth = { Authorization: `Bearer ${token}` }
  return {
    user,
    add: (slug: string) => request(app).put(`/api/v1/me/favorites/${slug}`).set(auth),
    remove: (slug: string) => request(app).delete(`/api/v1/me/favorites/${slug}`).set(auth),
  }
}

/** Sản phẩm khách thấy được: đang bán, có một phối màu đang bán. */
async function visibleProduct(data: { slug?: string; isActive?: boolean } = {}) {
  const product = await makeProduct(data)
  await makeColorway({ productId: product.id })
  return product
}

const rowsOf = (userId: string) =>
  prisma.favorite.findMany({ where: { userId }, select: { productId: true, createdAt: true } })

describe('favorites', () => {
  it('FR-FAV-01: adding twice keeps one row and its time; removing twice or removing a stranger is 204', async () => {
    const me = await signedIn()
    const product = await visibleProduct()

    expect((await me.add(product.slug)).status).toBe(204)
    const [first] = await rowsOf(me.user.id)
    expect((await me.add(product.slug)).status).toBe(204)
    expect(await rowsOf(me.user.id)).toEqual([first])

    expect((await me.remove(product.slug)).status).toBe(204)
    expect((await me.remove(product.slug)).status).toBe(204)
    expect((await me.remove('khong-co-san-pham-nay')).status).toBe(204)
    expect(await rowsOf(me.user.id)).toEqual([])
  })

  it('FR-FAV-01: a hidden or unknown product cannot be added (404)', async () => {
    const me = await signedIn()
    const hidden = await visibleProduct({ isActive: false })
    const noColorway = await makeProduct()
    const hiddenColorway = await makeProduct()
    await makeColorway({ productId: hiddenColorway.id, isActive: false })

    for (const slug of [hidden.slug, noColorway.slug, hiddenColorway.slug, 'khong-co']) {
      const res = await me.add(slug)
      expect(res.status).toBe(404)
      expect(res.body.code).toBe('NOT_FOUND')
    }
    expect((await me.add('Sai_Dinh_Dang')).status).toBe(400)
  })

  it('FR-FAV-01, BR-22: the 101st product is FAVORITES_FULL; re-adding one already in the list still works', async () => {
    const me = await signedIn()
    const category = await makeCategory()
    const products = []
    for (let i = 0; i < MAX_FAVORITES; i += 1) {
      products.push(await makeProduct({ categoryId: category.id }))
    }
    await prisma.favorite.createMany({
      data: products.map((p) => ({ userId: me.user.id, productId: p.id })),
    })
    const extra = await visibleProduct()
    await makeColorway({ productId: products[0]!.id })

    const res = await me.add(extra.slug)

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('FAVORITES_FULL')
    expect((await me.add(products[0]!.slug)).status).toBe(204)
    expect(await prisma.favorite.count({ where: { userId: me.user.id } })).toBe(MAX_FAVORITES)
  })

  it('BR-22: two requests racing for the last slot add exactly one product', async () => {
    const me = await signedIn()
    const category = await makeCategory()
    for (let i = 0; i < MAX_FAVORITES - 1; i += 1) {
      await makeFavorite({
        userId: me.user.id,
        productId: (await makeProduct({ categoryId: category.id })).id,
      })
    }
    const [a, b] = [await visibleProduct(), await visibleProduct()]

    const results = await Promise.all([me.add(a.slug), me.add(b.slug)])

    expect(results.map((r) => r.status).toSorted()).toEqual([204, 422])
    expect(await prisma.favorite.count({ where: { userId: me.user.id } })).toBe(MAX_FAVORITES)
  })

  it('FR-FAV-01: every favorites route needs a signed-in customer', async () => {
    const product = await visibleProduct()
    const responses = await Promise.all([
      request(app).put(`/api/v1/me/favorites/${product.slug}`),
      request(app).delete(`/api/v1/me/favorites/${product.slug}`),
    ])
    expect(responses.map((r) => r.status)).toEqual([401, 401])
  })
})
