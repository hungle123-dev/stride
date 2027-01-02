import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { purgeBankAccounts } from '../../../src/modules/order/services/bank-account-purge.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeDeliveredOrder } from '../../support/delivered.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()
const BANK = { bank: 'Vietcombank', number: '0123456789', holder: 'NGUYEN AN' }

beforeEach(resetDatabase)
afterEach(() => {
  vi.useRealTimers()
})
afterAll(async () => {
  await prisma.$disconnect()
})

async function signIn(role: 'ADMIN' | 'WAREHOUSE' | 'CUSTOMER') {
  const user = await makeUser({ role })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}`
  return { user, auth }
}

/** Đơn đã giao 2 đôi của một khách, mua 2.000.000 được giảm 200.000. */
async function setup(deliveredAt = new Date()) {
  const { auth, user } = await signIn('CUSTOMER')
  const order = await makeDeliveredOrder({ quantity: 2, discount: 200_000, deliveredAt })
  await prisma.order.update({ where: { id: order.id }, data: { userId: user.id } })
  const { skuId } = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } })
  const path = `/api/v1/orders/${order.code}/returns`
  const send = (quantity: number) =>
    request(app)
      .post(path)
      .set('Authorization', auth)
      .send({ reason: 'Chật quá', items: [{ skuId, quantity }], bankAccount: BANK })
  const read = () => request(app).get(path).set('Authorization', auth)
  return { send, read, skuId, auth, path }
}

async function staff(role: 'ADMIN' | 'WAREHOUSE' = 'ADMIN') {
  const { auth } = await signIn(role)
  return {
    list: (query = '') =>
      request(app).get(`/api/v1/admin/returns${query}`).set('Authorization', auth),
    move: (id: string, body: object) =>
      request(app)
        .post(`/api/v1/admin/returns/${id}/transitions`)
        .set('Authorization', auth)
        .send(body),
  }
}

const stockOf = async (id: string) => (await prisma.sku.findUniqueOrThrow({ where: { id } })).stock

describe('returns', () => {
  it('FR-RET-01: refunds the item price minus its share of the discount', async () => {
    const { send, read } = await setup()

    const res = await send(1)

    expect(res.status).toBe(201)
    expect(res.body.requests[0]).toMatchObject({ status: 'REQUESTED', refundAmount: 900_000 })
    expect((await read()).body.returnable[0].quantity).toBe(1)
    const events = await prisma.outboxEvent.findMany({ where: { type: 'RETURN_UPDATED' } })
    expect(events).toHaveLength(1)
  })

  it('FR-RET-01: two requests at once cannot return more than was bought', async () => {
    const { send } = await setup()

    const results = await Promise.all([send(2), send(2)])

    expect(results.map((r) => r.status).toSorted()).toEqual([201, 409])
    expect(await prisma.orderReturn.count()).toBe(1)
  })

  it('FR-RET-01: is closed after 30 days', async () => {
    const { send, read } = await setup(new Date(Date.now() - 31 * 24 * 60 * 60_000))

    expect((await read()).body.returnableUntil).toBeNull()
    expect((await send(1)).body.code).toBe('RETURN_NOT_ALLOWED')
  })

  it('BR-28: still takes a request on the last instant of day 30, not after', async () => {
    // Đứng giờ: đơn giao đúng 30 ngày trước, rồi nhích thêm 1 ms
    vi.useFakeTimers({ toFake: ['Date'] })
    const now = Date.now()
    const { send } = await setup(new Date(now - 30 * 24 * 60 * 60_000))

    vi.setSystemTime(now + 1)
    const late = await send(1)
    vi.setSystemTime(now)
    const inTime = await send(1)

    expect(late.body.code).toBe('RETURN_NOT_ALLOWED')
    expect(inTime.status).toBe(201)
  })

  it('FR-RET-01: refuses more than the number left', async () => {
    const { send } = await setup()

    expect((await send(3)).body.errors[0].path).toBe('items')
  })

  it('FR-RET-02: restocks once on receipt, even when clicked twice', async () => {
    const { send, skuId } = await setup()
    const admin = await staff()
    const { id } = (await send(2)).body.requests[0]
    await admin.move(id, { to: 'APPROVED' })
    const before = await stockOf(skuId)

    const clicks = await Promise.all([
      admin.move(id, { to: 'RECEIVED' }),
      admin.move(id, { to: 'RECEIVED' }),
    ])

    expect(clicks.map((r) => r.status).toSorted()).toEqual([200, 409])
    expect(await stockOf(skuId)).toBe(before + 2)
    const entries = await prisma.stockMovement.findMany({ where: { reason: 'RETURN_RECEIVED' } })
    expect(entries).toMatchObject([{ skuId, delta: 2, stockAfter: before + 2 }])
    expect((await admin.move(id, { to: 'REFUNDED' })).body.nextStatuses).toEqual([])
    expect((await admin.list('?status=REFUNDED')).body.data).toHaveLength(1)
  })

  it('FR-RET-02: rejecting needs a reason and frees the items again', async () => {
    const { send, read } = await setup()
    const admin = await staff()
    const { id } = (await send(2)).body.requests[0]

    expect((await admin.move(id, { to: 'REJECTED' })).status).toBe(400)
    expect((await admin.move(id, { to: 'REFUNDED' })).status).toBe(409)
    await admin.move(id, { to: 'REJECTED', note: 'Hàng đã qua sử dụng' })

    expect((await read()).body.returnable[0].quantity).toBe(2)
  })

  it('FR-RET-02: a damaged parcel is received without restocking', async () => {
    const { send, skuId } = await setup()
    const admin = await staff()
    const { id } = (await send(2)).body.requests[0]
    await admin.move(id, { to: 'APPROVED' })
    const before = await stockOf(skuId)

    const received = await admin.move(id, { to: 'RECEIVED', restock: false })

    expect(received.body.status).toBe('RECEIVED')
    expect(await stockOf(skuId)).toBe(before)
  })

  it('FR-RET-02: an approved request can still be rejected, with a reason', async () => {
    const { send, read } = await setup()
    const admin = await staff()
    const { id } = (await send(2)).body.requests[0]
    const approved = await admin.move(id, { to: 'APPROVED' })

    expect(approved.body.nextStatuses).toEqual(['RECEIVED', 'REJECTED'])
    expect((await admin.move(id, { to: 'REJECTED' })).status).toBe(400)
    await admin.move(id, { to: 'REJECTED', note: 'Hàng không đúng mô tả' })
    expect((await read()).body.returnable[0].quantity).toBe(2)
  })

  it('FR-ADM-12: warehouse staff handle the parcel but cannot record the refund', async () => {
    const { send } = await setup()
    const warehouse = await staff('WAREHOUSE')
    const { id } = (await send(1)).body.requests[0]
    await warehouse.move(id, { to: 'APPROVED' })

    const received = await warehouse.move(id, { to: 'RECEIVED' })
    const refunded = await warehouse.move(id, { to: 'REFUNDED' })

    expect(received.body.nextStatuses).toEqual([])
    expect(refunded.status).toBe(403)
  })
})

describe('returns of a COD order', () => {
  it('BR-28: needs a bank account, shown only to who may record refunds', async () => {
    const { send, skuId, auth, path } = await setup()

    const missing = await request(app)
      .post(path)
      .set('Authorization', auth)
      .send({ reason: 'Chật quá', items: [{ skuId, quantity: 1 }] })
    const sent = await send(1)
    const admin = await (await staff('ADMIN')).list()
    const warehouse = await (await staff('WAREHOUSE')).list()

    expect(missing.body.errors).toEqual([
      { path: 'bankAccount', message: 'Nhập tài khoản nhận tiền hoàn' },
    ])
    expect(sent.status).toBe(201)
    expect(sent.body.requests[0]).not.toHaveProperty('bankAccount')
    expect(admin.body.data[0].bankAccount).toEqual(BANK)
    expect(warehouse.body.data[0].bankAccount).toBeNull()
    expect(JSON.stringify(warehouse.body)).not.toContain(BANK.number)
  })
})

describe('bank accounts of closed returns', () => {
  it('FR-RET-03: clears them 30 days after the return closed, never on an open one', async () => {
    const now = new Date('2027-03-01T00:00:00Z')
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
    const make = async (status: 'REFUNDED' | 'REJECTED' | 'RECEIVED', days: number) => {
      const order = await makeDeliveredOrder({})
      const bank = { bankName: BANK.bank, bankAccount: BANK.number, bankHolder: BANK.holder }
      const data = { orderId: order.id, status, reason: 'Chật', refundAmount: 1, ...bank }
      const row = await prisma.orderReturn.create({ data: { ...data, updatedAt: daysAgo(days) } })
      return row.id
    }
    const old = [await make('REFUNDED', 31), await make('REJECTED', 31)]
    const kept = [await make('REFUNDED', 29), await make('RECEIVED', 90)]

    expect(await purgeBankAccounts(now)).toBe(2)

    const left = await prisma.orderReturn.findMany({ where: { bankAccount: { not: null } } })
    expect(left.map(({ id }) => id).toSorted()).toEqual(kept.toSorted())
    const cleared = await prisma.orderReturn.findMany({ where: { id: { in: old } } })
    expect(cleared.every((row) => row.bankName === null && row.bankHolder === null)).toBe(true)
  })
})
