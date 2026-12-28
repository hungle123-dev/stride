import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { ownerPrisma, resetDatabase } from '../../support/database.ts'
import { makeOrder, makeSku, makeUser } from '../../support/factories.ts'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

// Database là lưới an toàn cuối cho tiền và lịch sử (04-database mục 3.4), độc lập với code
describe('order constraints', () => {
  it('BR-24: the discount cannot exceed the goods', async () => {
    const user = await makeUser()

    await expect(
      makeOrder({ userId: user.id, subtotal: 100, discount: 101, shippingFee: 30, total: 29 }),
    ).rejects.toThrow(/orders_discount_range/)
  })

  it('BR-01: total must equal subtotal plus shipping', async () => {
    const user = await makeUser()

    await expect(
      makeOrder({ userId: user.id, subtotal: 100, shippingFee: 30, total: 131 }),
    ).rejects.toThrow(/orders_total_sum/)
  })

  it('FR-ORD-06: the code must follow STR-YYMMDD-XXXXXX without 0, O, 1, I', async () => {
    const user = await makeUser()

    await expect(makeOrder({ userId: user.id, code: 'STR-261222-ABC0EF' })).rejects.toThrow(
      /orders_code_format/,
    )
    await expect(makeOrder({ userId: user.id, code: 'STR-261222-ABCDEF' })).resolves.toBeDefined()
  })

  it('FR-ORD-04: one idempotency key per customer', async () => {
    const [a, b] = [await makeUser(), await makeUser()]
    await makeOrder({ userId: a.id, idempotencyKey: 'k1' })

    await expect(makeOrder({ userId: a.id, idempotencyKey: 'k1' })).rejects.toThrow(
      /idempotency_key/,
    )
    await expect(makeOrder({ userId: b.id, idempotencyKey: 'k1' })).resolves.toBeDefined()
  })

  it('FR-ORD-10: a cancelled order must have cancelled_at, and only a cancelled one', async () => {
    const user = await makeUser()

    await expect(makeOrder({ userId: user.id, status: 'CANCELLED' })).rejects.toThrow(
      /orders_cancelled_at_matches_status/,
    )
    await expect(makeOrder({ userId: user.id, cancelledAt: new Date() })).rejects.toThrow(
      /orders_cancelled_at_matches_status/,
    )
  })

  it('BR-11: an order line total must equal unit price times quantity', async () => {
    const user = await makeUser()
    const order = await makeOrder({ userId: user.id })
    const sku = await makeSku()
    const line = {
      orderId: order.id,
      skuId: sku.id,
      productName: 'x',
      colorwayName: 'x',
      styleCode: 'x',
      size: '42',
      unitPrice: 100_000,
    }

    await expect(
      prisma.orderItem.create({ data: { ...line, quantity: 2, lineTotal: 150_000 } }),
    ).rejects.toThrow(/order_items_line_total/)
    await expect(
      prisma.orderItem.create({ data: { ...line, quantity: 6, lineTotal: 600_000 } }),
    ).rejects.toThrow(/order_items_quantity_range/)
  })

  it('FR-ORD-11: status history can be added to but never changed or removed', async () => {
    const user = await makeUser()
    const order = await makeOrder({ userId: user.id })

    // Vai của app không có quyền; vai chủ có quyền nhưng trigger chặn
    for (const [client, refusal] of [
      [prisma, /permission denied/],
      [ownerPrisma, /chỉ được thêm/],
    ] as const) {
      const history = client.orderStatusHistory
      await expect(history.updateMany({ data: { reason: 'sửa' } })).rejects.toThrow(refusal)
      await expect(history.deleteMany({})).rejects.toThrow(refusal)
    }
    await prisma.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: 'PENDING',
        toStatus: 'CONFIRMED',
        changedByUserId: user.id,
      },
    })
    expect(await prisma.orderStatusHistory.count()).toBe(2)
  })

  it('INF-70: the app role cannot change the schema', async () => {
    for (const ddl of [
      prisma.$executeRaw`DROP TABLE orders CASCADE`,
      prisma.$executeRaw`ALTER TABLE orders DROP COLUMN total`,
      prisma.$executeRaw`TRUNCATE audit_logs`,
      prisma.$executeRaw`CREATE TABLE intruder (id int)`,
    ]) {
      await expect(ddl).rejects.toThrow(/permission denied|must be owner/)
    }
  })

  it('BR-11: a SKU with order lines cannot be deleted', async () => {
    const user = await makeUser()
    const order = await makeOrder({ userId: user.id })
    const [line] = await prisma.orderItem.findMany({ where: { orderId: order.id } })

    await expect(prisma.sku.delete({ where: { id: line!.skuId } })).rejects.toThrow()
  })
})
