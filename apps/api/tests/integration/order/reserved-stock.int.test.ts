import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'
import { makeShopper } from '../../support/shopper.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(() => prisma.$disconnect())

/** Khách đặt một đơn COD một đôi; trả về hàm để nhân viên chuyển đơn và đọc hai số của size. */
async function placedOrder() {
  const shopper = await makeShopper(app)
  const { body } = await shopper.quote({ shippingMethod: 'STANDARD' })
  const placed = await shopper.order({
    shippingMethod: 'STANDARD',
    paymentMethod: 'COD',
    expectedTotal: body.total,
    expectedLines: [{ skuId: shopper.sku.id, quantity: 1, unitPrice: 1_000_000 }],
  })
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  let version = 0
  return {
    cancelByCustomer: () => shopper.cancel(placed.body.code),
    move: async (to: string, extra: object = {}) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${placed.body.code}/transitions`)
        .set('Authorization', auth)
        .send({ to, version: version++, ...extra })
      expect(res.status).toBe(200)
    },
    numbers: () =>
      prisma.sku.findUniqueOrThrow({
        where: { id: shopper.sku.id },
        select: { stock: true, reserved: true },
      }),
  }
}

describe('reserved stock', () => {
  it('BR-31: the database refuses a negative count', async () => {
    const order = await placedOrder()
    const { id } = await prisma.sku.findFirstOrThrow()

    await expect(prisma.sku.update({ where: { id }, data: { reserved: -1 } })).rejects.toThrow(
      'skus_reserved_non_negative',
    )
    expect(await order.numbers()).toEqual({ stock: 9, reserved: 1 })
  })

  it('BR-31: holds the pair until it leaves the warehouse', async () => {
    const order = await placedOrder()

    expect(await order.numbers()).toEqual({ stock: 9, reserved: 1 })
    await order.move('CONFIRMED')
    expect(await order.numbers()).toEqual({ stock: 9, reserved: 1 })
    await order.move('SHIPPING', { trackingCode: 'GHN123456' })
    expect(await order.numbers()).toEqual({ stock: 9, reserved: 0 })
    await order.move('DELIVERED')
    expect(await order.numbers()).toEqual({ stock: 9, reserved: 0 })
  })

  it('BR-31: gives the pair back when the order is cancelled before shipping', async () => {
    const order = await placedOrder()

    await order.cancelByCustomer()

    expect(await order.numbers()).toEqual({ stock: 10, reserved: 0 })
  })

  it.each([
    [true, 10],
    [false, 9],
  ])('BR-31: a failed delivery (restock %s) holds nothing', async (restock, stock) => {
    const order = await placedOrder()
    await order.move('CONFIRMED')
    await order.move('SHIPPING', { trackingCode: 'GHN123456' })

    await order.move('CANCELLED', { reason: 'Giao không được', restock })

    expect(await order.numbers()).toEqual({ stock, reserved: 0 })
  })
})
