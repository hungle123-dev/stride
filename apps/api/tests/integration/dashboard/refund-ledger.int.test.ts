import { readFileSync } from 'node:fs'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { findDailySales } from '../../../src/modules/dashboard/repositories/sales.repository.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { addDays, vietnamDay } from '../../../src/shared/models/vietnam-day.ts'
import { ownerPrisma, resetDatabase } from '../../support/database.ts'
import { makeDeliveredOrder } from '../../support/delivered.ts'
import { makeUser } from '../../support/factories.ts'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const DAY = 24 * 60 * 60 * 1_000
const daysAgo = (n: number) => new Date(Date.now() - n * DAY)
const dayOf = (n: number) => addDays(vietnamDay(new Date()), -n)

describe('refunds ledger', () => {
  it('BR-25: a refund lowers the day it was made, not the day of delivery', async () => {
    const order = await makeDeliveredOrder({ quantity: 2, deliveredAt: daysAgo(3) })
    const before = await findDailySales(daysAgo(7))

    await prisma.refund.create({ data: { orderId: order.id, amount: 1, returnId: null } })
    const request = await prisma.orderReturn.create({
      data: { orderId: order.id, reason: 'Chật', refundAmount: 900_000, status: 'REFUNDED' },
    })
    await prisma.refund.create({
      data: { orderId: order.id, returnId: request.id, amount: 900_000 },
    })

    // Khoản không gắn yêu cầu đổi trả (đơn huỷ, thu trùng) không phải doanh thu nên không trừ
    expect(await findDailySales(daysAgo(7))).toEqual([
      { date: dayOf(3), revenue: before[0]!.revenue, orders: 1 },
      { date: dayOf(0), revenue: -900_000, orders: 0 },
    ])
  })

  it('BR-27: the migration copies both kinds of old refunds, dated from the audit log', async () => {
    const admin = await makeUser({ role: 'ADMIN' })
    const order = await makeDeliveredOrder({ quantity: 2 })
    const request = await prisma.orderReturn.create({
      data: { orderId: order.id, reason: 'Chật', refundAmount: 900_000, status: 'REFUNDED' },
    })
    const after = { status: 'REFUNDED' }
    const log = { actorId: admin.id, targetId: request.id, targetLabel: order.code, after }
    await prisma.auditLog.create({
      data: { ...log, action: 'return.transition', createdAt: daysAgo(2) },
    })

    const sql = readFileSync('prisma/migrations/20261231110000_refunds/migration.sql', 'utf8')
    const copies = sql
      .slice(sql.indexOf('-- Chép dữ liệu cũ'))
      .replace(/^--.*$/gm, '')
      .split(';')
    for (const statement of copies.filter((part) => part.includes('INSERT'))) {
      // Câu lệnh đọc từ file migration trong repo, không từ đầu vào
      // eslint-disable-next-line no-restricted-properties
      await ownerPrisma.$executeRawUnsafe(statement)
    }

    const [copied, ...rest] = await prisma.refund.findMany()
    expect(rest).toEqual([])
    expect(copied).toMatchObject({ returnId: request.id, amount: 900_000, createdById: admin.id })
    expect(vietnamDay(copied!.createdAt)).toBe(dayOf(2))
  })
})
