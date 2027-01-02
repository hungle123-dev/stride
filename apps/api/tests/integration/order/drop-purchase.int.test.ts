import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { expireOverdueOrders } from '../../../src/modules/order/services/payment-expiry.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeAddress, makeSku, makeUser } from '../../support/factories.ts'
import { fakeGateway } from '../../support/gateway.ts'

const app = createApp()
const HOUR = 3_600_000
const at = (hours: number) => new Date(Date.now() + hours * HOUR)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function makeDrop(stock: number, opensAt = at(-1), endsAt = at(1)) {
  const sku = await makeSku({ stock })
  const drop = await prisma.drop.create({ data: { colorwayId: sku.colorwayId, opensAt, endsAt } })
  const colorway = await prisma.colorway.findUniqueOrThrow({ where: { id: sku.colorwayId } })
  // Phí giao tiêu chuẩn của test là 0
  return { dropId: drop.id, skuId: sku.id, total: colorway.salePrice ?? colorway.price }
}

async function buyer(target: { dropId: string; skuId: string; total: number }) {
  const user = await makeUser()
  const address = await makeAddress({ userId: user.id })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())}`
  return (key: string = randomUUID(), skuId = target.skuId) =>
    request(app)
      .post(`/api/v1/drops/${target.dropId}/orders`)
      .set('Authorization', auth)
      .set('Idempotency-Key', key)
      .send({ skuId, addressId: address.id, expectedTotal: target.total })
}

const stockOf = async (id: string) => (await prisma.sku.findUniqueOrThrow({ where: { id } })).stock

describe('POST /api/v1/drops/:id/orders', () => {
  it('FR-DROP-03: 50 buyers for 10 pairs → exactly 10 orders, 40 out of stock', async () => {
    const drop = await makeDrop(10)
    const buyers = await Promise.all(Array.from({ length: 50 }, () => buyer(drop)))

    const results = await Promise.all(buyers.map((buy) => buy()))

    const codes = results.map((res) => (res.status === 201 ? 'OK' : res.body.code))
    expect(codes.filter((code) => code === 'OK')).toHaveLength(10)
    expect(codes.filter((code) => code === 'OUT_OF_STOCK')).toHaveLength(40)
    expect(await stockOf(drop.skuId)).toBe(0)
    expect(await prisma.order.count({ where: { dropId: drop.dropId } })).toBe(10)
  })

  it('FR-DROP-03: the buyer of the last pair can resend and still gets the order', async () => {
    const drop = await makeDrop(1)
    const buy = await buyer(drop)
    const key = randomUUID()

    const first = await buy(key)
    const again = await buy(key)

    expect(again.status).toBe(200)
    expect(again.body.code).toBe(first.body.code)
  })

  it('FR-DROP-03: one account clicking twice at once gets one order', async () => {
    const drop = await makeDrop(5)
    const buy = await buyer(drop)

    const results = await Promise.all([buy(), buy()])

    expect(results.map((res) => res.status).toSorted()).toEqual([201, 409])
    expect(results.find((res) => res.status === 409)?.body.code).toBe('DROP_LIMIT')
    expect(await stockOf(drop.skuId)).toBe(4)
  })

  it('FR-ORD-03, FR-DROP-03: a total that no longer matches places no order', async () => {
    const drop = await makeDrop(5)
    const buy = await buyer({ ...drop, total: drop.total - 1000 })

    const response = await buy()

    expect([response.status, response.body.code]).toEqual([409, 'PRICE_CHANGED'])
    expect(await stockOf(drop.skuId)).toBe(5)
  })

  it('FR-DROP-03: a key reused for another size is refused', async () => {
    const drop = await makeDrop(5)
    const buy = await buyer(drop)
    const key = randomUUID()
    await buy(key)

    const response = await buy(key, (await makeSku()).id)

    expect([response.status, response.body.code]).toEqual([409, 'IDEMPOTENCY_KEY_REUSED'])
  })

  it("FR-DROP-03: another account's address is not accepted", async () => {
    const drop = await makeDrop(5)
    const other = await makeAddress({ userId: (await makeUser()).id })
    const user = await makeUser()
    const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())

    const response = await request(app)
      .post(`/api/v1/drops/${drop.dropId}/orders`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID())
      .send({ skuId: drop.skuId, addressId: other.id, expectedTotal: drop.total })

    expect(response.status).toBe(404)
    expect(await stockOf(drop.skuId)).toBe(5)
  })

  it('FR-DROP-03: resending the same key returns the same order with its payment link', async () => {
    const drop = await makeDrop(5)
    const buy = await buyer(drop)
    const key = randomUUID()

    const first = await buy(key)
    const again = await buy(key)

    expect(first.body).toMatchObject({ paymentMethod: 'ONLINE', status: 'PENDING' })
    expect(first.body.paymentUrl).toContain('vnp_')
    expect(again.status).toBe(200)
    expect(again.body.code).toBe(first.body.code)
  })

  it('FR-DROP-03: an unpaid pair goes back on sale, but not to the same account', async () => {
    const drop = await makeDrop(1)
    const first = await buyer(drop)
    const second = await buyer(drop)
    await first()

    await expireOverdueOrders(at(0.5), fakeGateway())
    const retry = await first()
    const other = await second()

    expect(retry.body.code).toBe('DROP_LIMIT')
    expect(other.status).toBe(201)
  })

  it('FR-DROP-03: refuses before opening, after closing and a size outside the drop', async () => {
    const early = await makeDrop(5, at(1), at(2))
    const late = await makeDrop(5, at(-2), at(-1))
    const open = await makeDrop(5)
    const outside = await makeSku()

    const tooEarly = await (await buyer(early))()
    const tooLate = await (await buyer(late))()
    const wrongSize = await (await buyer(open))(randomUUID(), outside.id)

    expect(tooEarly.body.code).toBe('DROP_NOT_OPEN')
    expect(tooLate.body.code).toBe('DROP_NOT_OPEN')
    expect(wrongSize.status).toBe(404)
  })

  it('FR-DROP-03: limits how often one account may click', async () => {
    const drop = await makeDrop(5)
    const buy = await buyer(drop)

    for (let n = 0; n < 10; n++) await buy()
    const blocked = await buy()

    expect(blocked.status).toBe(429)
  })
})
