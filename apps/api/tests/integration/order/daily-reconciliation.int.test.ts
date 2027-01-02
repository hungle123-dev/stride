import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { reconcileDays } from '../../../src/modules/order/services/daily-reconciliation.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makePayment, makeUser } from '../../support/factories.ts'
import { fakeGateway, gatewayResult } from '../../support/gateway.ts'

// 02:00 ngày 24 giờ Việt Nam: ngày vừa xong là 23/12
const NOW = new Date('2026-12-23T19:00:00Z')
const YESTERDAY = new Date('2026-12-23T03:00:00Z')
const HOUR = 3_600_000

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function paid(data: Parameters<typeof makePayment>[0] = {}) {
  const order = await makeOrder({
    paymentMethod: 'ONLINE',
    paymentStatus: 'PAID',
    createdAt: YESTERDAY,
  })
  const payment = await makePayment({
    orderId: order.id,
    status: 'SUCCEEDED',
    createdAt: YESTERDAY,
    ...data,
  })
  return { order, payment }
}

const dayOf = async (day: string) =>
  prisma.paymentReconciliation.findUnique({ where: { day: new Date(`${day}T00:00:00Z`) } })

describe('reconcileDays', () => {
  it('FR-PAY-08: a day where both sides agree has no mismatch and is not asked again', async () => {
    const { payment } = await paid()
    const gateway = fakeGateway(() => gatewayResult(payment.amount))

    expect(await reconcileDays(NOW, gateway)).toBe(0)
    await reconcileDays(new Date(NOW.getTime() + HOUR), gateway)

    expect(await dayOf('2026-12-23')).toMatchObject({
      checked: 1,
      gatewayChecked: true,
      mismatches: [],
    })
    expect(gateway.asked).toEqual([payment.id])
    expect(await dayOf('2026-12-24')).toBeNull()
  })

  it('FR-PAY-08: records what differs, and changes no money', async () => {
    const wrongAmount = await paid()
    const missed = await paid({ status: 'EXPIRED' })
    await prisma.order.update({
      where: { id: missed.order.id },
      data: { paymentStatus: 'UNPAID' },
    })
    const gateway = fakeGateway((id) =>
      id === missed.payment.id
        ? gatewayResult(missed.payment.amount)
        : gatewayResult(wrongAmount.payment.amount + 1),
    )

    expect(await reconcileDays(NOW, gateway)).toBe(2)

    const rows = (await dayOf('2026-12-23'))?.mismatches
    expect(rows).toHaveLength(2)
    expect(rows).toEqual(
      expect.arrayContaining([
        { kind: 'AMOUNT', orderCode: wrongAmount.order.code, paymentId: wrongAmount.payment.id },
        { kind: 'STATUS', orderCode: missed.order.code, paymentId: missed.payment.id },
      ]),
    )
    const saved = await prisma.payment.findUniqueOrThrow({ where: { id: missed.payment.id } })
    expect(saved.status).toBe('EXPIRED')
  })

  it('FR-PAY-08: finds a paid order without a charge and a refund larger than the charge', async () => {
    const unpaid = await makeOrder({
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      createdAt: YESTERDAY,
    })
    const { order, payment } = await paid()
    await prisma.refund.create({
      data: {
        orderId: order.id,
        paymentId: payment.id,
        amount: payment.amount + 1,
        createdAt: YESTERDAY,
      },
    })

    await reconcileDays(
      NOW,
      fakeGateway(() => gatewayResult(payment.amount)),
    )

    expect((await dayOf('2026-12-23'))?.mismatches).toEqual([
      { kind: 'PAID_WITHOUT_CHARGE', orderCode: unpaid.code, paymentId: null },
      { kind: 'OVER_REFUNDED', orderCode: order.code, paymentId: null },
    ])
  })

  it('FR-PAY-08: without the gateway the day stays unchecked, then is done on a later run', async () => {
    const { payment } = await paid()
    await paid()
    const down = fakeGateway(() => ({ kind: 'unavailable' }))

    await reconcileDays(NOW, down)

    expect(await dayOf('2026-12-23')).toMatchObject({ checked: 0, gatewayChecked: false })
    expect(down.asked).toHaveLength(1)
    await reconcileDays(
      new Date(NOW.getTime() + HOUR),
      fakeGateway(() => gatewayResult(payment.amount)),
    )
    expect(await dayOf('2026-12-23')).toMatchObject({ checked: 2, gatewayChecked: true })
  })

  it('FR-PAY-08: a payment asked about minutes ago is left for the next run', async () => {
    await paid({ lastCheckedAt: new Date(NOW.getTime() - 60_000) })

    await reconcileDays(NOW, fakeGateway())

    expect(await dayOf('2026-12-23')).toMatchObject({ checked: 0, gatewayChecked: false })
  })
})

describe('GET /api/v1/admin/payment-reconciliations', () => {
  it('FR-PAY-08: shows the newest day first to people who may record refunds', async () => {
    await reconcileDays(NOW, fakeGateway())
    const as = async (role: 'ADMIN' | 'WAREHOUSE') => {
      const user = await makeUser({ role })
      const token = await signAccessToken({ userId: user.id, role }, new Date())
      return request(createApp())
        .get('/api/v1/admin/payment-reconciliations')
        .set('Authorization', `Bearer ${token}`)
    }

    const res = await as('ADMIN')

    expect(res.body.data.map((row: { day: string }) => row.day)).toEqual([
      '2026-12-23',
      '2026-12-22',
      '2026-12-21',
    ])
    expect((await as('WAREHOUSE')).status).toBe(403)
  })
})
