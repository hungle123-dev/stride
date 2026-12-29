import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { setStock } from '../../../src/modules/catalog/services/inventory.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'
import { makeShopper } from '../../support/shopper.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(() => prisma.$disconnect())

const movements = (skuId: string) =>
  prisma.stockMovement.findMany({ where: { skuId }, orderBy: { id: 'asc' } })

/** Đặt một đơn COD đúng với giỏ của khách. */
async function placeOrder(shopper: Awaited<ReturnType<typeof makeShopper>>) {
  const { body } = await shopper.quote({ shippingMethod: 'STANDARD' })
  return shopper.order({
    shippingMethod: 'STANDARD',
    paymentMethod: 'COD',
    expectedTotal: body.total,
    expectedLines: [{ skuId: shopper.sku.id, quantity: 1, unitPrice: 1_000_000 }],
  })
}

describe('stock movements', () => {
  it('BR-30: records who and which order changed the stock', async () => {
    const shopper = await makeShopper(app)
    const staff = await makeUser({ role: 'ADMIN' })

    const placed = await placeOrder(shopper)
    await shopper.cancel(placed.body.code)
    const { version } = await prisma.sku.findUniqueOrThrow({ where: { id: shopper.sku.id } })
    await setStock(shopper.sku.id, { stock: 4, version }, staff.id)

    const order = await prisma.order.findUniqueOrThrow({ where: { code: placed.body.code } })
    expect(await movements(shopper.sku.id)).toMatchObject([
      { reason: 'OPENING', delta: 10, stockAfter: 10, orderId: null },
      { reason: 'ORDER_PLACED', delta: -1, stockAfter: 9, orderId: order.id },
      { reason: 'ORDER_CANCELLED', delta: 1, stockAfter: 10, orderId: order.id },
      { reason: 'STAFF_SET', delta: -6, stockAfter: 4, actorId: staff.id },
    ])
  })

  it('BR-30: the deltas still add up to the stock after buyers race for it', async () => {
    const first = await makeShopper(app)
    const others = await Promise.all(Array.from({ length: 7 }, () => makeShopper(app)))
    // Cả tám người cùng tranh một size còn 3 đôi
    await prisma.sku.update({ where: { id: first.sku.id }, data: { stock: 3 } })
    await prisma.cartItem.updateMany({ data: { skuId: first.sku.id } })
    const shoppers = [first, ...others.map((other) => ({ ...other, sku: first.sku }))]

    await Promise.all(shoppers.map(placeOrder))

    const rows = await movements(first.sku.id)
    const { stock, reserved } = await prisma.sku.findUniqueOrThrow({ where: { id: first.sku.id } })
    expect(stock).toBe(0)
    // Ba người mua được, ba đôi còn nằm trên kệ chờ giao
    expect(reserved).toBe(3)
    expect(rows.reduce((sum, row) => sum + row.delta, 0)).toBe(stock)
    expect(rows.filter((row) => row.reason === 'ORDER_PLACED')).toHaveLength(3)
    // Đổi ngoài app vẫn được ghi, chỉ là không rõ lý do
    expect(rows.filter((row) => row.reason === 'UNKNOWN')).toHaveLength(1)
  })

  it('BR-30: the app role cannot rewrite history', async () => {
    await makeShopper(app)

    await expect(prisma.stockMovement.deleteMany()).rejects.toThrow()
  })
})
