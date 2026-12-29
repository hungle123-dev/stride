import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function admin() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  return (code: string, body: object) =>
    request(app)
      .post(`/api/v1/admin/orders/${code}/transitions`)
      .set('Authorization', auth)
      .send(body)
}

async function stockOfOrder(orderId: string) {
  const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId } })
  return (await prisma.sku.findUniqueOrThrow({ where: { id: item.skuId } })).stock
}

describe('POST /api/v1/admin/orders/:code/transitions', () => {
  it('FR-ADM-06: walks an order PENDING → CONFIRMED → SHIPPING → DELIVERED', async () => {
    const transition = await admin()
    const { code } = await makeOrder()

    const confirmed = await transition(code, { to: 'CONFIRMED', version: 0 })
    const shipping = await transition(code, {
      to: 'SHIPPING',
      version: 1,
      trackingCode: 'GHN123456',
    })
    const delivered = await transition(code, { to: 'DELIVERED', version: 2 })

    expect(confirmed.status).toBe(200)
    expect(confirmed.body).toMatchObject({ status: 'CONFIRMED', version: 1 })
    expect(confirmed.body.allowedTransitions).toEqual(['SHIPPING', 'CANCELLED'])
    expect(shipping.body).toMatchObject({ status: 'SHIPPING', trackingCode: 'GHN123456' })
    expect(delivered.body).toMatchObject({ status: 'DELIVERED', allowedTransitions: [] })
    expect(delivered.body.history.map((h: { toStatus: string }) => h.toStatus)).toEqual([
      'PENDING',
      'CONFIRMED',
      'SHIPPING',
      'DELIVERED',
    ])
  })

  it('FR-ORD-14: refuses to ship without a tracking code', async () => {
    const transition = await admin()
    const { code } = await makeOrder({ status: 'CONFIRMED' })

    const res = await transition(code, { to: 'SHIPPING', version: 0, trackingCode: '  ' })
    const missing = await transition(code, { to: 'SHIPPING', version: 0 })

    expect(res.status).toBe(400)
    expect(missing.body.errors).toEqual([{ path: 'trackingCode', message: 'Nhập mã vận đơn' }])
  })

  it('BR-12: delivering a COD order marks it paid (TC-ST-06)', async () => {
    const transition = await admin()
    const { code } = await makeOrder({ status: 'SHIPPING' })

    const res = await transition(code, { to: 'DELIVERED', version: 0 })

    expect(res.body.paymentStatus).toBe('PAID')
  })

  it('FR-ADM-06: refuses a move not in the table → 409 INVALID_TRANSITION', async () => {
    const transition = await admin()
    const { code } = await makeOrder()

    const res = await transition(code, { to: 'DELIVERED', version: 0 })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('INVALID_TRANSITION')
    expect(res.body.errors).toEqual([{ from: 'PENDING', to: 'DELIVERED' }])
  })

  it('FR-ADM-06: cancelling a confirmed order needs a reason (TC-ST-05)', async () => {
    const transition = await admin()
    const { code, id } = await makeOrder({ status: 'CONFIRMED' })

    const missing = await transition(code, { to: 'CANCELLED', version: 0 })
    const stock = await stockOfOrder(id)
    const res = await transition(code, { to: 'CANCELLED', reason: 'Khách gọi huỷ', version: 0 })

    expect(missing.status).toBe(400)
    expect(missing.body.errors).toEqual([{ path: 'reason', message: 'Nhập lý do huỷ đơn' }])
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'CANCELLED', cancelReason: 'Khách gọi huỷ' })
    expect(await stockOfOrder(id)).toBe(stock + 1)
  })

  it('FR-ADM-06: a failed delivery cancels the order, needs a reason and restocks', async () => {
    const transition = await admin()
    const { code, id } = await makeOrder({ status: 'SHIPPING' })
    const stock = await stockOfOrder(id)

    const missing = await transition(code, { to: 'CANCELLED', version: 0 })
    const res = await transition(code, {
      to: 'CANCELLED',
      reason: 'Không liên lạc được',
      version: 0,
    })

    expect(missing.status).toBe(400)
    expect(res.body).toMatchObject({ status: 'CANCELLED', cancelReason: 'Không liên lạc được' })
    expect(await stockOfOrder(id)).toBe(stock + 1)
  })

  it('BR-09: goods lost on the way are not restocked, and the decision is audited', async () => {
    const transition = await admin()
    const shipping = await makeOrder({ status: 'SHIPPING' })
    const confirmed = await makeOrder({ status: 'CONFIRMED' })
    const [lost, shelved] = [await stockOfOrder(shipping.id), await stockOfOrder(confirmed.id)]
    const cancel = { to: 'CANCELLED', reason: 'Thất lạc', version: 0, restock: false }

    await transition(shipping.code, cancel)
    // Đơn chưa rời kho thì hàng vẫn ở đó, gửi gì cũng cộng lại
    await transition(confirmed.code, cancel)

    expect(await stockOfOrder(shipping.id)).toBe(lost)
    expect(await stockOfOrder(confirmed.id)).toBe(shelved + 1)
    const logs = await prisma.auditLog.findMany({ where: { action: 'order.write_off' } })
    expect(logs.map((log) => log.targetLabel)).toEqual([shipping.code])
  })

  it('BR-09: staff cancelling a pending order returns stock without a reason', async () => {
    const transition = await admin()
    const { code, id } = await makeOrder()
    const stock = await stockOfOrder(id)

    const res = await transition(code, { to: 'CANCELLED', version: 0 })

    expect(res.body.status).toBe('CANCELLED')
    expect(await stockOfOrder(id)).toBe(stock + 1)
  })

  it('FR-ADM-07: refuses a stale version → 409 VERSION_CONFLICT with the current state', async () => {
    const transition = await admin()
    const { code } = await makeOrder()
    await transition(code, { to: 'CONFIRMED', version: 0 })

    const res = await transition(code, { to: 'SHIPPING', version: 0 })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('VERSION_CONFLICT')
    expect(res.body.errors).toEqual([{ status: 'CONFIRMED', version: 1 }])
  })

  it('FR-ADM-07: two staff confirming at once → one succeeds, one 409, one history row (TC-ST-04)', async () => {
    const [first, second] = [await admin(), await admin()]
    const { code, id } = await makeOrder()

    const results = await Promise.all([
      first(code, { to: 'CONFIRMED', version: 0 }),
      second(code, { to: 'CONFIRMED', version: 0 }),
    ])

    expect(results.map((res) => res.status).toSorted()).toEqual([200, 409])
    expect(results.find((res) => res.status === 409)?.body.code).toBe('VERSION_CONFLICT')
    const history = await prisma.orderStatusHistory.count({
      where: { orderId: id, toStatus: 'CONFIRMED' },
    })
    expect(history).toBe(1)
  })

  it('FR-ADM-07: two staff cancelling at once return stock only once', async () => {
    const [first, second] = [await admin(), await admin()]
    const { code, id } = await makeOrder()
    const stock = await stockOfOrder(id)

    await Promise.all([
      first(code, { to: 'CANCELLED', version: 0 }),
      second(code, { to: 'CANCELLED', version: 0 }),
    ])

    expect(await stockOfOrder(id)).toBe(stock + 1)
  })

  it('FR-ADM-06: answers 404 for an unknown code and 400 for a bad body', async () => {
    const transition = await admin()
    const { code } = await makeOrder()

    const unknown = await transition('STR-261222-ZZZZZZ', { to: 'CONFIRMED', version: 0 })
    const bad = await transition(code, { to: 'LOST', version: 0 })

    expect(unknown.status).toBe(404)
    expect(bad.status).toBe(400)
  })
})

async function trackingCaller(role: 'ADMIN' | 'WAREHOUSE' = 'WAREHOUSE') {
  const user = await makeUser({ role })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}`
  return (code: string, body: object) =>
    request(app)
      .patch(`/api/v1/admin/orders/${code}/tracking`)
      .set('Authorization', auth)
      .send(body)
}

describe('PATCH /api/v1/admin/orders/:code/tracking', () => {
  it('FR-ADM-18: changes the code, bumps version and writes the audit log once', async () => {
    const change = await trackingCaller()
    const { code, id } = await makeOrder({ status: 'SHIPPING' })

    const res = await change(code, { trackingCode: 'GHN999', version: 0 })
    const same = await change(code, { trackingCode: 'GHN999', version: 1 })

    expect(res.body).toMatchObject({ trackingCode: 'GHN999', version: 1, status: 'SHIPPING' })
    expect(same.body.version).toBe(1)
    const logs = await prisma.auditLog.findMany({ where: { targetId: id } })
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ action: 'order.tracking', after: { trackingCode: 'GHN999' } })
  })

  it('FR-ORD-14: keeps the carrier until staff name another, with its lookup page', async () => {
    const change = await trackingCaller()
    const { code } = await makeOrder({ status: 'SHIPPING' })

    await change(code, { trackingCode: 'A1', carrier: 'GHTK', version: 0 })
    const kept = await change(code, { trackingCode: 'A2', version: 1 })
    const moved = await change(code, { trackingCode: 'A2', carrier: 'GHN', version: 2 })

    expect(kept.body.carrier).toEqual({
      code: 'GHTK',
      name: 'Giao Hàng Tiết Kiệm',
      trackingUrl: 'https://i.ghtk.vn',
    })
    expect(moved.body).toMatchObject({ version: 3, carrier: { code: 'GHN' } })
  })

  it('FR-ADM-18: refuses a stale version or an order that is not shipping', async () => {
    const change = await trackingCaller()
    const shipping = await makeOrder({ status: 'SHIPPING' })
    const delivered = await makeOrder({ status: 'DELIVERED' })

    const stale = await change(shipping.code, { trackingCode: 'A1', version: 5 })
    const late = await change(delivered.code, { trackingCode: 'A1', version: 0 })

    expect(stale.body.code).toBe('VERSION_CONFLICT')
    expect(late.body.code).toBe('INVALID_TRANSITION')
  })
})
