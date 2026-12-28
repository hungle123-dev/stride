import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeOrder, makeProduct, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

/** Sản phẩm đang bán có một SKU, để đặt đơn chứa nó. */
async function product(data: { isActive?: boolean } = {}) {
  const p = await makeProduct(data)
  const sku = await makeSku({ colorwayId: (await makeColorway({ productId: p.id })).id })
  return { ...p, skuId: sku.id }
}

async function customer() {
  const user = await makeUser()
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  const auth = { Authorization: `Bearer ${token}` }
  const url = (slug: string) => `/api/v1/products/${slug}/reviews/me`
  return {
    user,
    /** BR-19: một đơn của khách này chứa SKU, ở trạng thái cho trước. */
    buys: (skuId: string, status: 'DELIVERED' | 'SHIPPING' = 'DELIVERED') =>
      makeOrder({ userId: user.id, status }, { skuId }),
    mine: (slug: string) => request(app).get(url(slug)).set(auth),
    save: (slug: string, body: Record<string, unknown>) =>
      request(app).put(url(slug)).set(auth).send(body),
    remove: (slug: string) => request(app).delete(url(slug)).set(auth),
  }
}

const ratingOf = (id: string) =>
  prisma.product.findUniqueOrThrow({
    where: { id },
    select: { ratingCount: true, ratingSum: true },
  })

describe('my review', () => {
  it('BR-19, FR-REV-01: only a customer with a delivered order for the product may review', async () => {
    const shoe = await product()
    const me = await customer()
    await me.buys(shoe.skuId, 'SHIPPING')
    await makeOrder({ status: 'DELIVERED' }, { skuId: shoe.skuId })

    const refused = await me.save(shoe.slug, { rating: 5 })
    expect(refused.status).toBe(403)
    expect(refused.body.code).toBe('REVIEW_NOT_ALLOWED')
    expect((await me.mine(shoe.slug)).body).toEqual({ canReview: false, review: null })

    await me.buys(shoe.skuId)
    const res = await me.save(shoe.slug, { rating: 4, comment: '  Êm chân.  ' })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      rating: 4,
      comment: 'Êm chân.',
      isHidden: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    })
    expect((await me.mine(shoe.slug)).body).toEqual({ canReview: true, review: res.body })
    expect(await ratingOf(shoe.id)).toEqual({ ratingCount: 1, ratingSum: 4 })
  })

  it('BR-20: writing again edits the one review; the product rating moves by the difference', async () => {
    const shoe = await product()
    const me = await customer()
    await me.buys(shoe.skuId)
    await me.save(shoe.slug, { rating: 4, comment: 'Tốt' })

    const res = await me.save(shoe.slug, { rating: 2, comment: '   ' })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ rating: 2, comment: null })
    expect(await prisma.review.count()).toBe(1)
    expect(await ratingOf(shoe.id)).toEqual({ ratingCount: 1, ratingSum: 2 })
  })

  it('BR-20: stars are whole numbers 1-5, comments plain text up to 2,000 characters', async () => {
    const shoe = await product()
    const me = await customer()
    await me.buys(shoe.skuId)

    for (const body of [
      {},
      { rating: 0 },
      { rating: 6 },
      { rating: 3.5 },
      { rating: '5' },
      { rating: 5, comment: 'a'.repeat(2_001) },
      { rating: 5, isHidden: false },
    ]) {
      expect((await me.save(shoe.slug, body)).status).toBe(400)
    }
    const html = await me.save(shoe.slug, { rating: 5, comment: '<b>đẹp</b>' })
    expect(html.body.comment).toBe('<b>đẹp</b>')
  })

  it('FR-REV-01: deleting gives the points back; deleting again is still 204', async () => {
    const shoe = await product()
    const me = await customer()
    await me.buys(shoe.skuId)
    await me.save(shoe.slug, { rating: 5 })

    expect((await me.remove(shoe.slug)).status).toBe(204)
    expect((await me.remove(shoe.slug)).status).toBe(204)
    expect((await me.remove('khong-co')).status).toBe(204)
    expect(await ratingOf(shoe.id)).toEqual({ ratingCount: 0, ratingSum: 0 })
  })

  it('BR-21: a hidden review stays hidden when edited and never counts', async () => {
    const shoe = await product()
    const me = await customer()
    await me.buys(shoe.skuId)
    await me.save(shoe.slug, { rating: 5 })
    // Nhân viên ẩn (REV-02): ẩn và trừ điểm cùng lúc
    await prisma.review.updateMany({ data: { isHidden: true } })
    await prisma.product.update({
      where: { id: shoe.id },
      data: { ratingCount: 0, ratingSum: 0 },
    })

    const res = await me.save(shoe.slug, { rating: 1 })

    expect(res.body).toMatchObject({ rating: 1, isHidden: true })
    expect(await ratingOf(shoe.id)).toEqual({ ratingCount: 0, ratingSum: 0 })
    expect((await me.remove(shoe.slug)).body).toMatchObject({ code: 'REVIEW_NOT_ALLOWED' })
    expect((await me.save(shoe.slug, { rating: 5 })).body).toMatchObject({ isHidden: true })
    expect(await ratingOf(shoe.id)).toEqual({ ratingCount: 0, ratingSum: 0 })
  })

  it('FR-REV-03: many customers reviewing at once leave the exact count and sum', async () => {
    const shoe = await product()
    const people = await Promise.all(Array.from({ length: 8 }, () => customer()))
    for (const person of people) await person.buys(shoe.skuId)

    const results = await Promise.all(
      people.map((person, i) => person.save(shoe.slug, { rating: (i % 5) + 1 })),
    )

    expect(results.map((r) => r.status)).toEqual(Array(8).fill(201))
    // 1+2+3+4+5+1+2+3
    expect(await ratingOf(shoe.id)).toEqual({ ratingCount: 8, ratingSum: 21 })
  })

  it('FR-REV-01: a hidden product is 404, and every route needs a signed-in customer', async () => {
    const shoe = await product({ isActive: false })
    const me = await customer()
    await me.buys(shoe.skuId)

    expect((await me.save(shoe.slug, { rating: 5 })).status).toBe(404)
    expect((await me.mine(shoe.slug)).status).toBe(404)
    const url = `/api/v1/products/${shoe.slug}/reviews/me`
    const anonymous = await Promise.all([
      request(app).get(url),
      request(app).put(url).send({ rating: 5 }),
      request(app).delete(url),
    ])
    expect(anonymous.map((r) => r.status)).toEqual([401, 401, 401])
  })
})

describe('public reviews', () => {
  async function reviewed(shoe: { id: string }, fullName: string, rating: number, at: string) {
    const user = await makeUser({ fullName })
    return prisma.review.create({
      data: { productId: shoe.id, userId: user.id, rating, createdAt: new Date(at) },
    })
  }

  it('FR-REV-02, BR-21, FR-REV-04: visible reviews newest first with the summary, short names, no email', async () => {
    const shoe = await product()
    await reviewed(shoe, 'Nguyễn Văn An', 5, '2026-12-01')
    await reviewed(shoe, 'Trần Bình', 4, '2026-12-03')
    const hidden = await reviewed(shoe, 'Lê Cúc', 1, '2026-12-02')
    await prisma.review.update({ where: { id: hidden.id }, data: { isHidden: true } })
    await prisma.product.update({ where: { id: shoe.id }, data: { ratingCount: 2, ratingSum: 9 } })

    const res = await request(app).get(`/api/v1/products/${shoe.slug}/reviews?limit=1`)

    expect(res.status).toBe(200)
    expect(res.body.data).toEqual([
      {
        id: expect.any(String),
        author: 'Trần B.',
        rating: 4,
        comment: null,
        createdAt: expect.any(String),
      },
    ])
    expect(res.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 })
    expect(res.body.summary.rating).toEqual({ average: 4.5, count: 2 })
    expect(res.body.summary.byStars.map((s: { count: number }) => s.count)).toEqual([1, 1, 0, 0, 0])
    expect(JSON.stringify(res.body)).not.toContain('@')
  })

  it('FR-REV-03: product cards carry the kept rating', async () => {
    const rated = await product()
    await product()
    await prisma.product.update({
      where: { id: rated.id },
      data: { ratingCount: 3, ratingSum: 13 },
    })

    const res = await request(app).get('/api/v1/products')

    const ratings = Object.fromEntries(
      res.body.data.map((c: { productSlug: string; rating: unknown }) => [c.productSlug, c.rating]),
    )
    expect(ratings).toEqual({
      [rated.slug]: { average: 4.3, count: 3 },
      [Object.keys(ratings).find((slug) => slug !== rated.slug) ?? '']: null,
    })
  })

  it('FR-REV-02: a hidden product has no public reviews (404)', async () => {
    const shoe = await product({ isActive: false })
    expect((await request(app).get(`/api/v1/products/${shoe.slug}/reviews`)).status).toBe(404)
  })
})
