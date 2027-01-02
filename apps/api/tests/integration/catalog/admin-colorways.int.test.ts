import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeOrder, makeProduct, makeSku, makeUser } from '../../support/factories.ts'
import { waitForBlockedQuery } from '../../support/locks.ts'

const app = createApp()
const UNKNOWN_ID = '01970000-0000-7000-8000-000000000000'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function admin() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  return {
    post: (path: string, body: object) =>
      request(app).post(`/api/v1${path}`).set('Authorization', auth).send(body),
    patch: (path: string, body: object) =>
      request(app).patch(`/api/v1${path}`).set('Authorization', auth).send(body),
  }
}

const colorwayBody = {
  styleCode: 'spr3-001',
  name: 'Đen/Trắng',
  colors: ['BLACK', 'WHITE'],
  price: 3_290_000,
  images: [
    { url: 'https://placehold.co/800x800/png?1', alt: 'Nhìn nghiêng' },
    { url: 'https://placehold.co/800x800/png?2', alt: 'Nhìn từ trên' },
  ],
}

describe('POST /api/v1/admin/products/:id/colorways', () => {
  it('FR-ADM-01: adds a colorway at the end, images in the order sent', async () => {
    const staff = await admin()
    const product = await makeProduct()
    await makeColorway({ productId: product.id, position: 0 })

    const res = await staff.post(`/admin/products/${product.id}/colorways`, colorwayBody)

    expect(res.status).toBe(201)
    expect(res.body.colorways).toHaveLength(2)
    expect(res.body.colorways[1]).toMatchObject({
      styleCode: 'SPR3-001',
      position: 1,
      salePrice: null,
      isActive: true,
      images: colorwayBody.images,
      skus: [],
    })
  })

  it('FR-ADM-01: accepts images served by the shop under /catalog/', async () => {
    const staff = await admin()
    const product = await makeProduct()
    const images = [{ url: '/catalog/SPR3-001-2.webp', alt: 'Nhìn nghiêng' }]

    const res = await staff.post(`/admin/products/${product.id}/colorways`, {
      ...colorwayBody,
      images,
    })

    expect(res.status).toBe(201)
    expect(res.body.colorways[0].images).toEqual(images)
  })

  it.each(['/catalog/../secret.png', '/other/a.webp', '//evil.test/a.png', 'ftp://x/a.png'])(
    'FR-ADM-02: rejects the image URL %s',
    async (url) => {
      const staff = await admin()
      const product = await makeProduct()

      const res = await staff.post(`/admin/products/${product.id}/colorways`, {
        ...colorwayBody,
        images: [{ url, alt: 'Ảnh' }],
      })

      expect(res.status).toBe(400)
      expect(res.body.errors[0].path).toBe('images.0.url')
    },
  )

  it('FR-ADM-01: refuses an image served over plain http', async () => {
    const staff = await admin()
    const colorway = await makeColorway()

    const res = await staff.patch(`/admin/colorways/${colorway.id}`, {
      version: 0,
      images: [{ url: 'http://img.example/a.png', alt: 'Nhìn nghiêng' }],
    })

    expect(res.status).toBe(400)
  })

  it('FR-ADM-02: rejects a style code already used → 409 STYLE_CODE_TAKEN', async () => {
    const staff = await admin()
    const product = await makeProduct()
    await makeColorway({ styleCode: 'SPR3-001' })

    const res = await staff.post(`/admin/products/${product.id}/colorways`, colorwayBody)

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('STYLE_CODE_TAKEN')
  })

  it('FR-ADM-02: rejects a sale price not below the price (BR-02) and an image without alt', async () => {
    const staff = await admin()
    const product = await makeProduct()
    const path = `/admin/products/${product.id}/colorways`

    const sale = await staff.post(path, { ...colorwayBody, salePrice: 3_290_000 })
    const alt = await staff.post(path, {
      ...colorwayBody,
      images: [{ url: 'https://x.vn/a.png', alt: ' ' }],
    })

    expect(sale.status).toBe(400)
    expect(sale.body.errors).toEqual([
      { path: 'salePrice', message: 'Giá sale phải lớn hơn 0 và nhỏ hơn giá gốc' },
    ])
    expect(alt.status).toBe(400)
    expect(alt.body.errors[0].path).toBe('images.0.alt')
  })

  it('FR-ADM-01: answers 404 for an unknown product', async () => {
    const res = await (await admin()).post(`/admin/products/${UNKNOWN_ID}/colorways`, colorwayBody)

    expect(res.status).toBe(404)
  })
})

describe('PATCH /api/v1/admin/colorways/:id', () => {
  it('FR-ADM-01: replaces the image list and edits the price', async () => {
    const staff = await admin()
    const product = await makeProduct()
    const res1 = await staff.post(`/admin/products/${product.id}/colorways`, colorwayBody)
    const colorwayId = res1.body.colorways[0].id
    const images = [{ url: 'https://placehold.co/800x800/png?3', alt: 'Đế giày' }]

    const res = await staff.patch(`/admin/colorways/${colorwayId}`, {
      version: 0,
      salePrice: 2_632_000,
      images,
    })

    expect(res.status).toBe(200)
    expect(res.body.colorways[0]).toMatchObject({ price: 3_290_000, salePrice: 2_632_000, images })
    expect(await prisma.productImage.count()).toBe(1)
  })

  it('FR-ADM-01: keeps at least one image on a colorway shoppers can see', async () => {
    const staff = await admin()
    const product = await makeProduct({ isActive: true })
    const created = await staff.post(`/admin/products/${product.id}/colorways`, colorwayBody)
    const path = `/admin/colorways/${created.body.colorways[0].id}`

    const cleared = await staff.patch(path, { version: 0, images: [] })
    expect(cleared.status).toBe(400)
    expect(cleared.body.errors[0].path).toBe('images')

    expect((await staff.patch(path, { version: 0, isActive: false, images: [] })).status).toBe(200)
    expect((await staff.patch(path, { version: 1, isActive: true })).status).toBe(400)
  })

  it('FR-ADM-02: checks BR-02 against the stored price when only one price is sent', async () => {
    const staff = await admin()
    const colorway = await makeColorway({ price: 3_290_000, salePrice: 2_632_000 })

    const res = await staff.patch(`/admin/colorways/${colorway.id}`, {
      version: 0,
      price: 2_000_000,
    })

    expect(res.status).toBe(400)
    expect(res.body.errors[0].path).toBe('salePrice')
  })

  it('FR-ADM-01: a new price does not change orders already placed (BR-11)', async () => {
    const staff = await admin()
    const order = await makeOrder()
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } })
    const sku = await prisma.sku.findUniqueOrThrow({ where: { id: item.skuId } })

    await staff.patch(`/admin/colorways/${sku.colorwayId}`, { version: 0, price: 4_000_000 })

    const after = await prisma.orderItem.findUniqueOrThrow({ where: { id: item.id } })
    expect(after.unitPrice).toBe(item.unitPrice)
  })
})

describe('POST /api/v1/admin/colorways/:id/skus', () => {
  it('FR-ADM-01: adds sizes, listed in size order', async () => {
    const staff = await admin()
    const colorway = await makeColorway()
    await makeSku({ colorwayId: colorway.id, size: '42', sizeOrder: 420 })

    const res = await staff.post(`/admin/colorways/${colorway.id}/skus`, { size: '41.5' })

    expect(res.status).toBe(201)
    expect(res.body.colorways[0].skus.map((s: { size: string }) => s.size)).toEqual(['41.5', '42'])
    expect(res.body.colorways[0].skus[0]).toMatchObject({ stock: 0, version: 0 })
  })

  it('FR-ADM-02: rejects a size the colorway already has → 409 SIZE_TAKEN', async () => {
    const staff = await admin()
    const colorway = await makeColorway()
    await makeSku({ colorwayId: colorway.id, size: 'M', sizeOrder: 30 })

    const res = await staff.post(`/admin/colorways/${colorway.id}/skus`, { size: 'm' })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('SIZE_TAKEN')
  })

  it('FR-ADM-02: rejects an unknown size format and an unknown colorway', async () => {
    const staff = await admin()
    const colorway = await makeColorway()

    const format = await staff.post(`/admin/colorways/${colorway.id}/skus`, { size: '42,5' })
    const unknown = await staff.post(`/admin/colorways/${UNKNOWN_ID}/skus`, { size: '42' })

    expect(format.status).toBe(400)
    expect(unknown.status).toBe(404)
  })
})

describe('admin catalog writes at the same time', () => {
  /** Chạy `request` trong lúc `write` còn giữ khoá và chưa commit. */
  async function during(
    write: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<unknown>,
    send: () => request.Test,
  ) {
    let pending: Promise<request.Response> | undefined
    await prisma.$transaction(async (tx) => {
      await write(tx)
      pending = send().then((response) => response)
      await waitForBlockedQuery()
    })
    return pending
  }

  it('FR-ADM-02: checks a sale price against the price being saved at that moment', async () => {
    const staff = await admin()
    const colorway = await makeColorway({ price: 3_290_000 })

    const res = await during(
      (tx) => tx.colorway.update({ where: { id: colorway.id }, data: { price: 1_000_000 } }),
      () => staff.patch(`/admin/colorways/${colorway.id}`, { version: 0, salePrice: 2_000_000 }),
    )

    expect(res?.status).toBe(400)
  })

  it('FR-ADM-01: two colorways added together take two positions', async () => {
    const staff = await admin()
    const product = await makeProduct()

    const res = await during(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM products WHERE id = ${product.id}::uuid FOR UPDATE`
        await makeColorwayIn(tx, product.id)
      },
      () => staff.post(`/admin/products/${product.id}/colorways`, colorwayBody),
    )

    expect(res?.status).toBe(201)
    const rows = await prisma.colorway.findMany({ where: { productId: product.id } })
    expect(rows.map((row) => row.position).toSorted()).toEqual([0, 1])
  })

  function makeColorwayIn(
    tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
    productId: string,
  ) {
    const { images: _images, ...data } = colorwayBody
    return tx.colorway.create({
      data: {
        ...data,
        styleCode: 'FIRST-001',
        colors: ['BLACK'],
        releasedAt: new Date('2026-12-01T00:00:00Z'),
        productId,
        position: 0,
      },
    })
  }
})

describe('two people editing one colorway', () => {
  it('FR-ADM-01: saving over a newer edit is refused and changes nothing', async () => {
    const staff = await admin()
    const colorway = await makeColorway({ price: 3_000_000 })
    const url = `/admin/colorways/${colorway.id}`
    await staff.patch(url, { version: 0, price: 2_500_000 })

    const late = await staff.patch(url, { version: 0, name: 'Đỏ' })

    expect(late.body.code).toBe('VERSION_CONFLICT')
    const row = await prisma.colorway.findUniqueOrThrow({ where: { id: colorway.id } })
    expect(row).toMatchObject({ price: 2_500_000, version: 1 })
  })
})
