import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeProduct, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function bearer(role: 'ADMIN' | 'CUSTOMER', userId?: string) {
  const id = userId ?? (await makeUser({ role })).id
  return { Authorization: `Bearer ${await signAccessToken({ userId: id, role }, new Date())}` }
}

/** Sản phẩm đang bán, điểm giữ sẵn khớp với các đánh giá đang hiện tạo ở `review`. */
async function shoe() {
  const product = await makeProduct()
  await makeColorway({ productId: product.id })
  return product
}

async function review(productId: string, rating: number, at: string, isHidden = false) {
  const user = await makeUser({ fullName: 'Nguyễn Văn An' })
  const row = await prisma.review.create({
    data: { productId, userId: user.id, rating, isHidden, createdAt: new Date(at) },
  })
  if (!isHidden) {
    await prisma.product.update({
      where: { id: productId },
      data: { ratingCount: { increment: 1 }, ratingSum: { increment: rating } },
    })
  }
  return { ...row, user }
}

const ratingOf = (id: string) =>
  prisma.product.findUniqueOrThrow({
    where: { id },
    select: { ratingCount: true, ratingSum: true },
  })

describe('admin reviews', () => {
  it('FR-REV-05: lists every review newest first, filtered by product and status, with the author', async () => {
    const [a, b] = [await shoe(), await shoe()]
    const shown = await review(a.id, 5, '2026-12-01')
    const hidden = await review(a.id, 1, '2026-12-02', true)
    await review(b.id, 4, '2026-12-03')
    const admin = await bearer('ADMIN')
    const list = (query: string) => request(app).get(`/api/v1/admin/reviews${query}`).set(admin)

    const all = await list('')
    const ofA = await list(`?product=${a.slug}`)
    const hiddenOnly = await list(`?product=${a.slug}&status=HIDDEN`)

    expect(all.body.meta.total).toBe(3)
    expect(ofA.body.data.map((r: { id: string }) => r.id)).toEqual([hidden.id, shown.id])
    expect(hiddenOnly.body.data).toEqual([
      {
        id: hidden.id,
        rating: 1,
        comment: null,
        isHidden: true,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        product: { slug: a.slug, name: a.name },
        author: { fullName: 'Nguyễn Văn An', email: hidden.user.email },
      },
    ])
    expect((await list('?status=ALL')).status).toBe(400)
  })

  it('BR-21: hiding takes the review out of the product rating, showing puts it back, twice is a no-op', async () => {
    const product = await shoe()
    const target = await review(product.id, 5, '2026-12-01')
    await review(product.id, 3, '2026-12-02')
    const admin = await bearer('ADMIN')
    const patch = (isHidden: boolean) =>
      request(app).patch(`/api/v1/admin/reviews/${target.id}`).set(admin).send({ isHidden })

    expect((await patch(true)).body).toMatchObject({ id: target.id, isHidden: true })
    await patch(true)
    expect(await ratingOf(product.id)).toEqual({ ratingCount: 1, ratingSum: 3 })

    await patch(false)
    await patch(false)
    expect(await ratingOf(product.id)).toEqual({ ratingCount: 2, ratingSum: 8 })
  })

  it('BR-21: a customer deleting while staff hide the same review leaves the rating exact', async () => {
    const product = await shoe()
    const target = await review(product.id, 4, '2026-12-01')
    const admin = await bearer('ADMIN')
    const owner = await bearer('CUSTOMER', target.user.id)

    await Promise.all([
      request(app).patch(`/api/v1/admin/reviews/${target.id}`).set(admin).send({ isHidden: true }),
      request(app).delete(`/api/v1/products/${product.slug}/reviews/me`).set(owner),
    ])

    // Xoá trước thì không còn gì; ẩn trước thì khách không xoá được, chỉ còn đánh giá đang ẩn
    expect(await prisma.review.count({ where: { isHidden: false } })).toBe(0)
    expect(await ratingOf(product.id)).toEqual({ ratingCount: 0, ratingSum: 0 })
  })

  it('FR-REV-05: filters by a slug as long as a product may have', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/reviews?product=${'a'.repeat(120)}`)
      .set(await bearer('ADMIN'))

    expect(res.status).toBe(200)
  })

  it('FR-REV-05: finds reviews by product name without accents', async () => {
    const jacket = await makeProduct({ name: 'Áo khoác gió' })
    const other = await shoe()
    const wanted = await review(jacket.id, 5, '2026-12-01')
    await review(other.id, 4, '2026-12-02')

    const res = await request(app)
      .get('/api/v1/admin/reviews?q=ao+khoac')
      .set(await bearer('ADMIN'))

    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual([wanted.id])
  })

  it('FR-REV-05: an unknown review is 404; staff cannot edit the text', async () => {
    const product = await shoe()
    const target = await review(product.id, 4, '2026-12-01')
    const admin = await bearer('ADMIN')

    const missing = await request(app)
      .patch('/api/v1/admin/reviews/01970000-0000-7000-8000-000000000000')
      .set(admin)
      .send({ isHidden: true })
    const edit = await request(app)
      .patch(`/api/v1/admin/reviews/${target.id}`)
      .set(admin)
      .send({ isHidden: true, comment: 'sửa' })

    expect(missing.status).toBe(404)
    expect(edit.status).toBe(400)
  })
})
