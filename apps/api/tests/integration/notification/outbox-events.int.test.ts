import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import type { Role } from '../../../src/shared/models/role.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeAddress, makeCartItem, makeOrder, makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()
const PRICE = 3_290_000

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function bearer(role: Role) {
  const user = await makeUser({ role })
  return { user, auth: `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}` }
}

async function placeOrder(stock: number) {
  const { user, auth } = await bearer('CUSTOMER')
  const address = await makeAddress({ userId: user.id })
  const sku = await makeSku({ stock })
  await makeCartItem({ userId: user.id, skuId: sku.id, quantity: 2 })
  return request(app)
    .post('/api/v1/orders')
    .set('Authorization', auth)
    .set('Idempotency-Key', `outbox-${user.id}`)
    .send({ addressId: address.id, expectedTotal: 2 * PRICE })
}

function events() {
  return prisma.outboxEvent.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })
}

describe('outbox events', () => {
  it('FR-NTF-01: placing an order records one ORDER_PLACED event, not yet dispatched', async () => {
    const res = await placeOrder(5)

    expect(res.status).toBe(201)
    const order = await prisma.order.findUniqueOrThrow({ where: { code: res.body.code } })
    expect(await events()).toEqual([
      expect.objectContaining({
        type: 'ORDER_PLACED',
        orderId: order.id,
        payload: {},
        dispatchedAt: null,
      }),
    ])
  })

  it('FR-NTF-01: an order rolled back for OUT_OF_STOCK leaves no event', async () => {
    const res = await placeOrder(1)

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('OUT_OF_STOCK')
    expect(await events()).toEqual([])
  })

  it('FR-NTF-01: replaying the same Idempotency-Key does not record a second event', async () => {
    const { user, auth } = await bearer('CUSTOMER')
    const address = await makeAddress({ userId: user.id })
    const sku = await makeSku({ stock: 5 })
    await makeCartItem({ userId: user.id, skuId: sku.id, quantity: 1 })
    const send = () =>
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', auth)
        .set('Idempotency-Key', 'same-key')
        .send({ addressId: address.id, expectedTotal: PRICE })

    expect((await send()).status).toBe(201)
    expect((await send()).status).toBe(200)
    expect(await events()).toHaveLength(1)
  })

  it('FR-NTF-01: a customer cancellation records the change with its reason', async () => {
    const { user, auth } = await bearer('CUSTOMER')
    const order = await makeOrder({ userId: user.id })

    const res = await request(app)
      .post(`/api/v1/orders/${order.code}/cancellation`)
      .set('Authorization', auth)
      .send({ reason: 'Đặt nhầm size' })

    expect(res.status).toBe(200)
    expect(await events()).toEqual([
      expect.objectContaining({
        type: 'ORDER_STATUS_CHANGED',
        orderId: order.id,
        payload: { from: 'PENDING', to: 'CANCELLED', reason: 'Đặt nhầm size' },
      }),
    ])
  })

  it('FR-NTF-01: each admin transition records one event; a VERSION_CONFLICT records none', async () => {
    const { auth } = await bearer('ADMIN')
    const order = await makeOrder()
    const transition = (body: object) =>
      request(app)
        .post(`/api/v1/admin/orders/${order.code}/transitions`)
        .set('Authorization', auth)
        .send(body)

    expect((await transition({ to: 'CONFIRMED', version: 0 })).status).toBe(200)
    expect((await transition({ to: 'SHIPPING', version: 0 })).status).toBe(409)
    expect((await transition({ to: 'SHIPPING', version: 1, trackingCode: 'GHN1' })).status).toBe(
      200,
    )

    expect((await events()).map((event) => event.payload)).toEqual([
      { from: 'PENDING', to: 'CONFIRMED', reason: null },
      { from: 'CONFIRMED', to: 'SHIPPING', reason: null },
    ])
  })
})
