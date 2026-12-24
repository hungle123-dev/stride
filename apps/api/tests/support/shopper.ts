import type { Express } from 'express'
import request from 'supertest'
import { signAccessToken } from '../../src/shared/infra/tokens.ts'
import {
  makeAddress,
  makeCartItem,
  makeColorway,
  makeProduct,
  makeSku,
  makeUser,
} from './factories.ts'

let keys = 0

/** Khách đã đăng nhập, có địa chỉ và `quantity` sản phẩm giá 1.000.000 đ trong giỏ. */
export async function makeShopper(app: Express, { quantity = 1 } = {}) {
  const user = await makeUser()
  const address = await makeAddress({ userId: user.id })
  const product = await makeProduct()
  const colorway = await makeColorway({ productId: product.id, price: 1_000_000 })
  const sku = await makeSku({ colorwayId: colorway.id, stock: 10 })
  if (quantity > 0) await makeCartItem({ userId: user.id, skuId: sku.id, quantity })
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  const bearer = `Bearer ${token}`
  return {
    user,
    bearer,
    address,
    sku,
    quote: (body: object) =>
      request(app).post('/api/v1/checkout/quote').set('Authorization', bearer).send(body),
    order: (body: object, key = `shopper-key-${++keys}`) =>
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', bearer)
        .set('Idempotency-Key', key)
        .send({ addressId: address.id, ...body }),
    getOrder: (code: string) =>
      request(app).get(`/api/v1/orders/${code}`).set('Authorization', bearer),
    cancel: (code: string) =>
      request(app).post(`/api/v1/orders/${code}/cancellation`).set('Authorization', bearer),
  }
}
