import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeCartItem,
  makeColorway,
  makeImage,
  makeProduct,
  makeSku,
  makeUser,
} from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function customer() {
  const user = await makeUser()
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  return {
    user,
    getCart: () => request(app).get('/api/v1/cart').set('Authorization', `Bearer ${token}`),
  }
}

describe('GET /api/v1/cart', () => {
  it('FR-CART-01: answers an empty cart before anything is added', async () => {
    const me = await customer()

    const res = await me.getCart()

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      items: [],
      itemCount: 0,
      subtotal: 0,
      shippingFee: 0,
      total: 0,
      canCheckout: false,
    })
    expect(await prisma.cart.count()).toBe(0)
  })

  it('FR-CART-04: prices lines at the current selling price', async () => {
    const me = await customer()
    const product = await makeProduct({ name: 'Pegasus 41', slug: 'pegasus-41' })
    const colorway = await makeColorway({
      productId: product.id,
      styleCode: 'PG-001',
      name: 'Đen',
      price: 3_290_000,
    })
    await makeImage({
      colorwayId: colorway.id,
      url: 'https://img.example/pg.png',
      alt: 'Pegasus đen',
    })
    const sku = await makeSku({ colorwayId: colorway.id, size: '42', stock: 10 })
    await makeCartItem({ userId: me.user.id, skuId: sku.id, quantity: 2 })
    // Giá giảm sau khi khách bỏ vào giỏ: giỏ phải theo giá mới
    await prisma.colorway.update({ where: { id: colorway.id }, data: { salePrice: 2_632_000 } })

    const res = await me.getCart()

    expect(res.body.items).toEqual([
      {
        skuId: sku.id,
        size: '42',
        quantity: 2,
        productName: 'Pegasus 41',
        productSlug: 'pegasus-41',
        colorwayName: 'Đen',
        styleCode: 'PG-001',
        image: { url: 'https://img.example/pg.png', alt: 'Pegasus đen' },
        unitPrice: 2_632_000,
        originalPrice: 3_290_000,
        lineTotal: 5_264_000,
        stockStatus: 'IN_STOCK',
        issue: null,
        maxQuantity: 5,
      },
    ])
    expect(res.body).toMatchObject({
      itemCount: 2,
      subtotal: 5_264_000,
      shippingFee: 0,
      total: 5_264_000,
      canCheckout: true,
    })
    expect(JSON.stringify(res.body)).not.toContain('"stock"')
  })

  it('FR-CART-04: flags hidden, sold-out and short lines and blocks checkout', async () => {
    const me = await customer()
    const hiddenProduct = await makeProduct({ isActive: false })
    const hidden = await makeSku({
      colorwayId: (await makeColorway({ productId: hiddenProduct.id })).id,
    })
    const hiddenColorway = await makeSku({
      colorwayId: (await makeColorway({ isActive: false })).id,
    })
    const soldOut = await makeSku({ stock: 0 })
    const short = await makeSku({ stock: 1 })
    const at = (minute: number) => ({ createdAt: new Date(`2026-12-22T10:0${minute}:00.000Z`) })
    await makeCartItem({ userId: me.user.id, skuId: hidden.id, ...at(1) })
    await makeCartItem({ userId: me.user.id, skuId: hiddenColorway.id, ...at(2) })
    await makeCartItem({ userId: me.user.id, skuId: soldOut.id, ...at(3) })
    await makeCartItem({ userId: me.user.id, skuId: short.id, quantity: 3, ...at(4) })

    const res = await me.getCart()

    expect(
      res.body.items.map((i: { issue: string; maxQuantity: number }) => [i.issue, i.maxQuantity]),
    ).toEqual([
      ['UNAVAILABLE', 0],
      ['UNAVAILABLE', 0],
      ['OUT_OF_STOCK', 0],
      ['INSUFFICIENT_STOCK', 1],
    ])
    expect(res.body.canCheckout).toBe(false)
  })

  it('BR-07: charges shipping below the free-shipping threshold', async () => {
    const me = await customer()
    const sku = await makeSku({ colorwayId: (await makeColorway({ price: 1_999_999 })).id })
    await makeCartItem({ userId: me.user.id, skuId: sku.id })

    expect((await me.getCart()).body).toMatchObject({
      subtotal: 1_999_999,
      shippingFee: 30_000,
      total: 2_029_999,
    })
  })

  it('FR-CART-01: shows only the caller’s own cart and requires sign-in', async () => {
    const me = await customer()
    const someoneElse = await makeUser()
    await makeCartItem({ userId: someoneElse.id })

    expect((await me.getCart()).body.items).toEqual([])
    expect((await request(app).get('/api/v1/cart')).status).toBe(401)
  })
})
