import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { orderCode } from '../../../src/modules/order/models/order-code.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeAddress, makeCartItem, makeOrder, makeSku, makeUser } from '../../support/factories.ts'

// Ép mã đơn ngẫu nhiên trùng với mã đã có: chỉ các lần gọi được xếp sẵn mới trả byte 0.
const forced = vi.hoisted(() => ({ zeroBytes: 0 }))
vi.mock('node:crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:crypto')>()
  return {
    ...actual,
    randomBytes: (size: number) => {
      if (forced.zeroBytes === 0) return actual.randomBytes(size)
      forced.zeroBytes--
      return Buffer.alloc(size)
    },
  }
})

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function orderWithCollidingCodes(collisions: number) {
  const user = await makeUser()
  const address = await makeAddress({ userId: user.id })
  const sku = await makeSku({ stock: 5 })
  await makeCartItem({ userId: user.id, skuId: sku.id, quantity: 2 })
  const taken = orderCode(new Date(), Buffer.alloc(6))
  await makeOrder({ code: taken })
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  forced.zeroBytes = collisions
  const res = await request(app)
    .post('/api/v1/orders')
    .set('Authorization', `Bearer ${token}`)
    .set('Idempotency-Key', 'retry-key-1')
    .send({ addressId: address.id, expectedTotal: 6_580_000 })
  return { res, taken, sku }
}

describe('order code collisions', () => {
  it('FR-ORD-06: draws another code when the random one is taken', async () => {
    const { res, taken, sku } = await orderWithCollidingCodes(1)

    expect(res.status).toBe(201)
    expect(res.body.code).not.toBe(taken)
    expect((await prisma.sku.findUniqueOrThrow({ where: { id: sku.id } })).stock).toBe(3)
  })

  it('FR-ORD-06: gives up after three taken codes without taking stock', async () => {
    const { res, sku } = await orderWithCollidingCodes(3)

    expect(res.status).toBe(500)
    expect((await prisma.sku.findUniqueOrThrow({ where: { id: sku.id } })).stock).toBe(5)
    expect(await prisma.order.count()).toBe(1)
  })
})
