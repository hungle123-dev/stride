import type request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeCartItem, makePromoCode } from '../../support/factories.ts'
import { waitForBlockedQuery } from '../../support/locks.ts'
import { makeShopper } from '../../support/shopper.ts'

const app = createApp()
const YESTERDAY = new Date(Date.now() - 24 * 60 * 60 * 1000)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function usedCount(code: string) {
  return (await prisma.promoCode.findUniqueOrThrow({ where: { code } })).usedCount
}

describe('POST /api/v1/checkout/quote with a promo code', () => {
  it('FR-ORD-13, BR-24: discounts the goods but not the shipping fee, ignoring case', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'STRIDE15', percent: 15 })

    const res = await me.quote({ promoCode: ' stride15 ', shippingMethod: 'EXPRESS' })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      promoCode: 'STRIDE15',
      subtotal: 1_000_000,
      discount: 150_000,
      shippingFee: 40_000,
      total: 890_000,
    })
    expect(await usedCount('STRIDE15')).toBe(0)
  })

  it('FR-ORD-13: reports no discount without a code', async () => {
    const me = await makeShopper(app)

    const res = await me.quote({})

    expect(res.body).toMatchObject({ promoCode: null, discount: 0, total: 1_000_000 })
  })

  it.each([
    ['NOT_FOUND', 'does not exist', null],
    ['NOT_FOUND', 'is switched off', { isActive: false }],
    ['EXPIRED', 'has expired', { expiresAt: YESTERDAY }],
    ['USED_UP', 'has no uses left', { maxUses: 2, usedCount: 2 }],
  ] as const)('BR-24: answers %s when the code %s', async (reason, _why, data) => {
    const me = await makeShopper(app)
    if (data !== null) await makePromoCode({ code: 'SALE10', ...data })

    const res = await me.quote({ promoCode: 'SALE10' })

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('PROMO_CODE_INVALID')
    expect(res.body.errors).toEqual([{ path: 'promoCode', reason }])
  })
})

describe('guessing promo codes', () => {
  it('NFR-05: a customer may look up 30 codes in 15 minutes', async () => {
    const me = await makeShopper(app)
    for (let i = 0; i < 30; i += 1) await me.quote({ promoCode: `DOAN${i}` })

    expect((await me.quote({ promoCode: 'DOAN30' })).status).toBe(429)
    expect((await me.quote({})).status).toBe(200)
  })

  it('NFR-05: a refusal that is not about the code gives the lookup back', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10' })
    await prisma.cartItem.deleteMany({})

    for (let i = 0; i < 35; i += 1) {
      expect((await me.quote({ promoCode: 'SALE10' })).body.code).toBe('CART_EMPTY')
    }
  })

  it('NFR-05: a code that works does not use up the lookups', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10' })

    for (let i = 0; i < 35; i += 1) {
      expect((await me.quote({ promoCode: 'SALE10' })).status).toBe(200)
    }
  })
})

describe('a code limited per customer', () => {
  const body = { promoCode: 'ONCE', expectedTotal: 900_000 }

  it('BR-24: is refused on the next order, and free again after a cancellation', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'ONCE', perUserLimit: 1 })
    const first = await me.order(body)
    await makeCartItem({ userId: me.user.id, skuId: me.sku.id, quantity: 1 })

    const quote = await me.quote({ promoCode: 'ONCE' })
    const second = await me.order(body)

    expect([first.status, quote.status, second.status]).toEqual([201, 422, 422])
    expect(second.body.errors).toEqual([{ path: 'promoCode', reason: 'USER_LIMIT' }])
    expect(await usedCount('ONCE')).toBe(1)

    await me.cancel(first.body.code)

    expect((await me.order(body)).status).toBe(201)
  })

  it('BR-24: counts each customer separately', async () => {
    await makePromoCode({ code: 'ONCE', perUserLimit: 1 })
    const [one, two] = [await makeShopper(app), await makeShopper(app)]

    expect((await one.order(body)).status).toBe(201)
    expect((await two.order(body)).status).toBe(201)
  })
})

describe('POST /api/v1/orders with a promo code', () => {
  it('FR-ORD-13, BR-24: snapshots the code and discount, charges the total and counts one use', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10', percent: 10 })

    const res = await me.order({
      promoCode: 'sale10',
      paymentMethod: 'ONLINE',
      expectedTotal: 900_000,
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ promoCode: 'SALE10', discount: 100_000, total: 900_000 })
    expect((await prisma.payment.findFirstOrThrow()).amount).toBe(900_000)
    expect(await usedCount('SALE10')).toBe(1)
  })

  it('BR-06: answers PRICE_CHANGED and keeps the use when the percent changed', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10', percent: 5 })

    const res = await me.order({ promoCode: 'SALE10', expectedTotal: 900_000 })

    expect(res.body.code).toBe('PRICE_CHANGED')
    expect(await usedCount('SALE10')).toBe(0)
  })

  it('FR-ORD-04: a replay does not count a second use, another code is another request', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10' })
    const body = { promoCode: 'SALE10', expectedTotal: 900_000 }
    await me.order(body, 'promo-key-0001')

    const replay = await me.order(body, 'promo-key-0001')
    const other = await me.order({ expectedTotal: 900_000 }, 'promo-key-0001')

    expect(replay.status).toBe(200)
    expect(other.body.code).toBe('IDEMPOTENCY_KEY_REUSED')
    expect(await usedCount('SALE10')).toBe(1)
  })

  it('BR-24: cancelling the order gives the use back once', async () => {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10', maxUses: 1 })
    const order = await me.order({ promoCode: 'SALE10', expectedTotal: 900_000 })

    await me.cancel(order.body.code)
    await me.cancel(order.body.code)

    expect(await usedCount('SALE10')).toBe(0)
  })

  it('BR-24: the last use goes to exactly one of five concurrent orders', async () => {
    await makePromoCode({ code: 'ONLYONE', maxUses: 1 })
    const shoppers = await Promise.all(Array.from({ length: 5 }, () => makeShopper(app)))

    const results = await Promise.all(
      shoppers.map((me) => me.order({ promoCode: 'ONLYONE', expectedTotal: 900_000 })),
    )

    expect(results.map((res) => res.status).toSorted()).toEqual([201, 422, 422, 422, 422])
    expect(await usedCount('ONLYONE')).toBe(1)
    expect(await prisma.order.count()).toBe(1)
  })
})

describe('a promo code changed while an order waits for stock', () => {
  /** Đơn đã tính tiền xong và đang chờ khoá SKU thì nhân viên đổi mã. */
  async function orderWhile(change: object) {
    const me = await makeShopper(app)
    await makePromoCode({ code: 'SALE10', percent: 10 })
    let pending: Promise<request.Response> | undefined
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM skus WHERE id = ${me.sku.id}::uuid FOR UPDATE`
      pending = me.order({ promoCode: 'SALE10', expectedTotal: 900_000 }).then((res) => res)
      await waitForBlockedQuery()
      await prisma.promoCode.update({ where: { code: 'SALE10' }, data: change })
    })
    return pending
  }

  it.each([
    ['switched off', { isActive: false }, 'PROMO_CODE_INVALID'],
    ['expired', { expiresAt: YESTERDAY }, 'PROMO_CODE_INVALID'],
    ['given another percent', { percent: 5 }, 'PRICE_CHANGED'],
  ])('BR-24: an order is refused when the code was %s', async (_, change, code) => {
    const res = await orderWhile(change)

    expect([res?.status, res?.body.code]).toEqual([code === 'PRICE_CHANGED' ? 409 : 422, code])
    expect(await usedCount('SALE10')).toBe(0)
    expect(await prisma.order.count()).toBe(0)
  })
})
