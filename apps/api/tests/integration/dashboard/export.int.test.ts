import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { vietnamDay } from '../../../src/shared/models/vietnam-day.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeDeliveredOrder } from '../../support/delivered.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signIn() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  return (path: string) => request(app).get(`/api/v1/admin${path}`).set('Authorization', auth)
}

const today = vietnamDay(new Date())
const range = `?from=${today}&to=${today}`

/** Đơn giao hôm nay: hàng 2.000.000, giảm 200.000, đã hoàn 900.000 do đổi trả một đôi. */
async function deliveredWithReturn() {
  const order = await makeDeliveredOrder({
    quantity: 2,
    discount: 200_000,
    deliveredAt: new Date(),
  })
  const refunded = { orderId: order.id, reason: 'Chật', refundAmount: 900_000 }
  const created = await prisma.orderReturn.create({ data: { ...refunded, status: 'REFUNDED' } })
  await prisma.refund.create({
    data: { orderId: order.id, returnId: created.id, amount: 900_000 },
  })
  return order
}

describe('admin exports', () => {
  it('BR-25: revenue leaves out money refunded for returns', async () => {
    const get = await signIn()
    await deliveredWithReturn()

    const dashboard = await get('/dashboard')
    const file = await get(`/exports/revenue.csv${range}`)

    expect(dashboard.body.revenue.total).toBe(900_000)
    expect(file.text).toBe(`\uFEFFNgày;Số đơn giao;Doanh thu\r\n${today};1;900000\r\n`)
  })

  it('FR-ADM-16: downloads orders as a file that cannot run formulas', async () => {
    const get = await signIn()
    const order = await deliveredWithReturn()
    await prisma.user.update({
      where: { id: order.userId },
      data: { fullName: '=HYPERLINK("x")' },
    })

    const res = await get(`/exports/orders.csv${range}`)

    expect(res.headers['content-type']).toContain('text/csv')
    expect(res.headers['content-disposition']).toContain(`don-hang-${today}-${today}.csv`)
    const [header, row] = res.text.split('\r\n')
    expect(header).toContain('Mã đơn;Ngày đặt')
    expect(row).toContain(order.code)
    expect(row).toContain('Đã giao;Khi nhận hàng;')
    expect(row).toContain(`"'=HYPERLINK(""x"")"`)
    expect(row?.endsWith(';900000')).toBe(true)
  })

  it('FR-RET-02: the order shows how much went back through returns', async () => {
    const get = await signIn()
    const order = await deliveredWithReturn()

    const res = await get(`/orders/${order.code}`)

    expect(res.body.returnRefunded).toBe(900_000)
    // Lịch sử ở trang quản trị nói ai đã thao tác
    expect(res.body.history[0]).toHaveProperty('actor')
  })

  it('FR-ADM-13: records who exported which days, so customer data has a trail', async () => {
    const get = await signIn()

    await get(`/exports/orders.csv${range}`)
    await get(`/exports/revenue.csv${range}`)

    const res = await get('/audit-logs?target=report')
    const shown = today.split('-').toReversed().join('/')
    expect(res.body.data.map((log: { targetLabel: string }) => log.targetLabel)).toEqual([
      `Doanh thu từ ${shown} đến ${shown}`,
      `Đơn hàng từ ${shown} đến ${shown}`,
    ])
  })

  it('FR-ADM-16: refuses a backwards range or more than a year', async () => {
    const get = await signIn()

    const backwards = await get('/exports/orders.csv?from=2026-02-01&to=2026-01-01')
    const tooLong = await get('/exports/orders.csv?from=2024-01-01&to=2026-01-01')

    expect([backwards.status, tooLong.status]).toEqual([400, 400])
  })
})
