import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makePayment, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function admin() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  return (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth)
}

const codesOf = (res: { body: { data: { code: string }[] } }) =>
  res.body.data.map((order) => order.code)

describe('GET /api/v1/admin/orders', () => {
  it('FR-ADM-09: finds orders even when the word matches more customers than the id list holds', async () => {
    const get = await admin()
    await prisma.user.createMany({
      data: Array.from({ length: 501 }, (_, i) => ({
        email: `khach${i}@vidu.test`,
        fullName: 'Trần Bình',
        passwordHash: 'x',
      })),
    })
    const last = await makeUser({ email: 'cuoi@vidu.test', fullName: 'Trần Bình' })
    const order = await makeOrder({ userId: last.id })

    expect(codesOf(await get('/admin/orders?q=tran%20binh'))).toEqual([order.code])
  })

  it("FR-ADM-05: lists every customer's orders newest first, with the customer", async () => {
    const get = await admin()
    const an = await makeUser({ email: 'an@example.com', fullName: 'Nguyễn An' })
    const binh = await makeUser({ email: 'binh@example.com' })
    const older = await makeOrder({ userId: an.id, createdAt: new Date('2026-12-01T08:00:00Z') })
    const newer = await makeOrder({ userId: binh.id, createdAt: new Date('2026-12-02T08:00:00Z') })

    const res = await get('/admin/orders?limit=1')

    expect(res.status).toBe(200)
    expect(res.body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 })
    expect(codesOf(res)).toEqual([newer.code])
    expect(codesOf(await get('/admin/orders?limit=1&page=2'))).toEqual([older.code])
    expect((await get('/admin/orders')).body.data[1]).toEqual({
      code: older.code,
      status: 'PENDING',
      paymentMethod: 'COD',
      paymentStatus: 'UNPAID',
      total: 3_290_000,
      itemCount: 1,
      customer: { email: 'an@example.com', fullName: 'Nguyễn An' },
      createdAt: '2026-12-01T08:00:00.000Z',
      needsRefund: false,
      suspectedCharge: false,
    })
  })

  it('FR-ADM-05: filters by status', async () => {
    const get = await admin()
    const user = await makeUser()
    await makeOrder({ userId: user.id })
    const confirmed = await makeOrder({ userId: user.id, status: 'CONFIRMED' })

    expect(codesOf(await get('/admin/orders?status=CONFIRMED'))).toEqual([confirmed.code])
  })

  it('BR-17: "needs refund" lists cancelled orders that were paid, whatever the status filter', async () => {
    const get = await admin()
    const user = await makeUser()
    const cancelled = { userId: user.id, status: 'CANCELLED', cancelledAt: new Date() } as const
    const refund = await makeOrder({ ...cancelled, paymentMethod: 'ONLINE', paymentStatus: 'PAID' })
    await makePayment({ orderId: refund.id, status: 'SUCCEEDED' })
    await makeOrder({ ...cancelled, paymentMethod: 'ONLINE' })
    await makeOrder({ userId: user.id, paymentMethod: 'ONLINE', paymentStatus: 'PAID' })

    expect(codesOf(await get('/admin/orders?needsRefund=true'))).toEqual([refund.code])
    expect(codesOf(await get('/admin/orders?needsRefund=true&status=PENDING'))).toEqual([
      refund.code,
    ])
    expect((await get('/admin/orders?needsRefund=false')).status).toBe(400)
  })

  it('FR-ADM-05: filters by order day in Vietnam time, including the last day', async () => {
    const get = await admin()
    const user = await makeUser()
    // 23:30 ngày 30/11 giờ Việt Nam: chưa sang 01/12
    await makeOrder({ userId: user.id, createdAt: new Date('2026-11-30T16:30:00Z') })
    // 00:30 ngày 01/12 và 23:30 ngày 02/12 giờ Việt Nam
    const first = await makeOrder({ userId: user.id, createdAt: new Date('2026-11-30T17:30:00Z') })
    const last = await makeOrder({ userId: user.id, createdAt: new Date('2026-12-02T16:30:00Z') })
    await makeOrder({ userId: user.id, createdAt: new Date('2026-12-02T17:30:00Z') })

    const res = await get('/admin/orders?from=2026-12-01&to=2026-12-02')

    expect(codesOf(res)).toEqual([last.code, first.code])
  })

  it('FR-ADM-05: finds by part of the code or of the customer email, ignoring case', async () => {
    const get = await admin()
    const an = await makeUser({ email: 'an.nguyen@example.com' })
    const byEmail = await makeOrder({ userId: an.id })
    const byCode = await makeOrder()

    expect(codesOf(await get('/admin/orders?q=AN.NGUYEN'))).toEqual([byEmail.code])
    expect(codesOf(await get(`/admin/orders?q=${byCode.code.slice(-6).toLowerCase()}`))).toEqual([
      byCode.code,
    ])
  })

  it('FR-ADM-05: rejects a range that ends before it starts → 400', async () => {
    const get = await admin()

    const res = await get('/admin/orders?from=2026-12-02&to=2026-12-01')

    expect(res.status).toBe(400)
    expect(res.body.errors[0].path).toBe('to')
  })
})

describe('GET /api/v1/admin/orders/:code', () => {
  it('FR-ADM-05: shows any order with its customer, version and next statuses', async () => {
    const get = await admin()
    const user = await makeUser({ email: 'an@example.com', fullName: 'Nguyễn An' })
    const order = await makeOrder({ userId: user.id, status: 'CONFIRMED', version: 1 })

    const res = await get(`/admin/orders/${order.code.toLowerCase()}`)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      code: order.code,
      status: 'CONFIRMED',
      version: 1,
      customer: { email: 'an@example.com', fullName: 'Nguyễn An' },
      allowedTransitions: ['SHIPPING', 'CANCELLED'],
    })
    expect(res.body.items).toHaveLength(1)
    expect(res.body.history).toHaveLength(1)
  })

  it('FR-ADM-05: answers 404 for an unknown code', async () => {
    const res = await (await admin())('/admin/orders/STR-261222-ZZZZZZ')

    expect(res.status).toBe(404)
  })
})
