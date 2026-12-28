import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeCategory,
  makeColorway,
  makeProduct,
  makeSku,
  makeSport,
  makeUser,
} from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function admin() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  return {
    get: (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth),
    post: (path: string, body: object) =>
      request(app).post(`/api/v1${path}`).set('Authorization', auth).send(body),
    patch: (path: string, body: object) =>
      request(app).patch(`/api/v1${path}`).set('Authorization', auth).send(body),
    delete: (path: string) => request(app).delete(`/api/v1${path}`).set('Authorization', auth),
  }
}

async function newProductBody() {
  const category = await makeCategory({ slug: 'giay-chay-bo', name: 'Chạy bộ' })
  await makeSport({ slug: 'chay-bo', name: 'Chạy bộ' })
  return {
    name: 'Stride Pace Runner 3',
    slug: 'stride-pace-runner-3',
    description: 'Giày chạy hằng ngày',
    gender: 'MEN',
    category: category.slug,
    sports: ['chay-bo'],
  }
}

describe('GET /api/v1/admin/products', () => {
  it('FR-ADM-01: lists hidden products too, newest first, with paging', async () => {
    const staff = await admin()
    const old = await makeProduct({ createdAt: new Date('2026-12-01T00:00:00Z') })
    const hidden = await makeProduct({
      isActive: false,
      createdAt: new Date('2026-12-02T00:00:00Z'),
    })
    await makeColorway({ productId: hidden.id })

    const first = await staff.get('/admin/products?limit=1')
    const second = await staff.get('/admin/products?limit=1&page=2')

    expect(first.status).toBe(200)
    expect(first.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 })
    expect(first.body.data[0]).toMatchObject({ id: hidden.id, isActive: false, colorwayCount: 1 })
    expect(second.body.data[0].id).toBe(old.id)
  })

  it('FR-ADM-01: finds a product by style code even when the variant is hidden', async () => {
    const staff = await admin()
    const product = await makeProduct()
    await makeProduct()
    await makeColorway({ productId: product.id, styleCode: 'SR2-002', isActive: false })
    const res = await staff.get('/admin/products?q=sr2-002')
    expect(res.body.data).toMatchObject([{ id: product.id }])
    expect(res.body.meta.total).toBe(1)
  })

  it('FR-ADM-02: any slug it accepts also opens on the shop', async () => {
    const slug = 'a'.repeat(110)
    const product = await makeProduct({ slug })
    await makeSku({ colorwayId: (await makeColorway({ productId: product.id })).id })

    expect((await request(app).get(`/api/v1/products/${slug}`)).status).toBe(200)
  })

  it('FR-ADM-01: finds products by name or slug, ignoring case', async () => {
    const staff = await admin()
    const byName = await makeProduct({ name: 'Pegasus Trail' })
    const bySlug = await makeProduct({ name: 'Khác', slug: 'pegasus-road' })
    await makeProduct({ name: 'Air Max' })

    const res = await staff.get('/admin/products?q=PEGASUS')

    expect(res.body.data.map((p: { id: string }) => p.id).toSorted()).toEqual(
      [byName.id, bySlug.id].toSorted(),
    )
  })
})

describe('POST /api/v1/admin/products', () => {
  it('FR-ADM-01: creates a product with its category and sports', async () => {
    const staff = await admin()

    const res = await staff.post('/admin/products', await newProductBody())

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      name: 'Stride Pace Runner 3',
      slug: 'stride-pace-runner-3',
      gender: 'MEN',
      isActive: false,
      category: { slug: 'giay-chay-bo', name: 'Chạy bộ' },
      sports: [{ slug: 'chay-bo', name: 'Chạy bộ' }],
      colorways: [],
    })
    expect((await staff.get(`/admin/products/${res.body.id}`)).body).toEqual(res.body)
  })

  it('FR-ADM-01: refuses to show a product that has no colorway yet', async () => {
    const staff = await admin()

    const res = await staff.post('/admin/products', {
      ...(await newProductBody()),
      isActive: true,
    })

    expect(res.status).toBe(400)
    expect(res.body.errors).toMatchObject([{ path: 'isActive' }])
  })
  it('FR-ADM-01: saving the sports in another order writes no audit line', async () => {
    const staff = await admin()
    await makeSport({ slug: 'yoga', name: 'Yoga' })
    const body = { ...(await newProductBody()), sports: ['chay-bo', 'yoga'] }
    const { id } = (await staff.post('/admin/products', body)).body

    await staff.patch(`/admin/products/${id}`, { version: 0, sports: ['yoga', 'chay-bo'] })

    expect(await prisma.auditLog.count({ where: { action: 'product.update' } })).toBe(0)
  })
  it('FR-ADM-02: generates unique URLs for two products with the same Vietnamese name', async () => {
    const staff = await admin()
    const body = { ...(await newProductBody()), slug: undefined, name: 'Đường chạy mới' }
    const first = await staff.post('/admin/products', body)
    const second = await staff.post('/admin/products', body)
    expect(first.status).toBe(201)
    expect(first.body.slug).toBe('duong-chay-moi')
    expect(second.status).toBe(201)
    expect(second.body.slug).toMatch(/^duong-chay-moi-[a-f0-9]{8}$/)
  })
  it('FR-ADM-02: rejects a slug already used → 409 SLUG_TAKEN', async () => {
    const staff = await admin()
    await makeProduct({ slug: 'stride-pace-runner-3' })

    const res = await staff.post('/admin/products', await newProductBody())

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('SLUG_TAKEN')
    expect(res.body.errors).toEqual([{ path: 'slug', message: 'Slug đã được dùng' }])
  })

  it('FR-ADM-02: rejects an unknown category or sport, and a malformed slug → 400', async () => {
    const staff = await admin()
    const body = await newProductBody()

    const category = await staff.post('/admin/products', { ...body, category: 'khong-co' })
    const sport = await staff.post('/admin/products', { ...body, sports: ['khong-co'] })
    const slug = await staff.post('/admin/products', { ...body, slug: 'Có Dấu' })

    expect(category.status).toBe(400)
    expect(category.body.errors).toEqual([{ path: 'category', message: 'Danh mục không tồn tại' }])
    expect(sport.body.errors[0].path).toBe('sports')
    expect(slug.body.errors[0].path).toBe('slug')
    expect(await prisma.product.count()).toBe(0)
  })
})

describe('PATCH /api/v1/admin/products/:id', () => {
  it('FR-ADM-01: keeps an incomplete product hidden until a colorway has an image and size', async () => {
    const staff = await admin()
    const product = await makeProduct({ isActive: false })
    const res = await staff.patch('/admin/products/' + product.id, { version: 0, isActive: true })
    expect(res.status).toBe(400)
    expect(res.body.errors[0].path).toBe('isActive')
  })

  it('FR-ADM-01: saving over someone else’s newer edit is refused', async () => {
    const staff = await admin()
    const product = await makeProduct()
    const url = `/admin/products/${product.id}`
    await staff.patch(url, { version: 0, name: 'Tên của người thứ nhất' })

    const late = await staff.patch(url, { version: 0, name: 'Tên của người thứ hai' })

    expect(late.status).toBe(409)
    expect(late.body.code).toBe('VERSION_CONFLICT')
    expect((await staff.get(url)).body).toMatchObject({
      version: 1,
      name: 'Tên của người thứ nhất',
    })
  })

  it('FR-ADM-01: edits fields and replaces the sports list', async () => {
    const staff = await admin()
    const created = (await staff.post('/admin/products', await newProductBody())).body
    await makeSport({ slug: 'tap-luyen', name: 'Tập luyện' })

    const res = await staff.patch(`/admin/products/${created.id}`, {
      version: 0,
      name: 'Stride Pace Runner 3 GTX',
      description: null,
      sports: ['tap-luyen'],
    })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      name: 'Stride Pace Runner 3 GTX',
      description: null,
      slug: 'stride-pace-runner-3',
      sports: [{ slug: 'tap-luyen', name: 'Tập luyện' }],
    })
  })

  it('FR-ADM-01: hiding a product removes it from the shop but keeps it for staff (BR-13)', async () => {
    const staff = await admin()
    const product = await makeProduct({ slug: 'an-di' })
    await makeSku({ colorwayId: (await makeColorway({ productId: product.id })).id })
    expect((await request(app).get('/api/v1/products/an-di')).status).toBe(200)

    const res = await staff.patch(`/admin/products/${product.id}`, { version: 0, isActive: false })

    expect(res.body.isActive).toBe(false)
    expect((await request(app).get('/api/v1/products/an-di')).status).toBe(404)
    expect((await request(app).get('/api/v1/products')).body.meta.total).toBe(0)
    expect((await staff.get(`/admin/products/${product.id}`)).body.colorways).toHaveLength(1)
  })

  it('FR-ADM-02: rejects renaming to a slug already used → 409 SLUG_TAKEN', async () => {
    const staff = await admin()
    const product = await makeProduct()
    await makeProduct({ slug: 'da-co' })

    const res = await staff.patch(`/admin/products/${product.id}`, { version: 0, slug: 'da-co' })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('SLUG_TAKEN')
  })

  it('FR-ADM-01: answers 404 for an unknown product and 400 for an empty change', async () => {
    const staff = await admin()
    const product = await makeProduct()

    const unknown = await staff.patch('/admin/products/01970000-0000-7000-8000-000000000000', {
      version: 0,
      isActive: false,
    })
    const empty = await staff.patch(`/admin/products/${product.id}`, { version: 0 })

    expect(unknown.status).toBe(404)
    expect(empty.status).toBe(400)
  })

  it('FR-ADM-01: has no way to delete a product', async () => {
    const staff = await admin()
    const product = await makeProduct()

    const res = await staff.delete(`/admin/products/${product.id}`)

    expect(res.status).toBe(404)
    expect(await prisma.product.count()).toBe(1)
  })
})

describe('admin product search', () => {
  it('FR-ADM-01: finds a name typed without accents, like the shop search', async () => {
    const user = await makeUser({ role: 'ADMIN' })
    const token = await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())
    await makeProduct({ name: 'Giày đá bóng', slug: 'sp-a' })
    await makeProduct({ name: 'Áo thun', slug: 'sp-b' })

    const res = await request(createApp())
      .get('/api/v1/admin/products?q=giay da')
      .set('Authorization', `Bearer ${token}`)

    expect(res.body.data.map((row: { name: string }) => row.name)).toEqual(['Giày đá bóng'])
    expect(res.body.meta.total).toBe(1)
  })
})
