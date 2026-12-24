import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeSku } from '../../support/factories.ts'

const app = createApp()
const BUYERS = 50
const RUNS = 20
/** Giá mặc định của factory, trên ngưỡng miễn phí giao hàng. */
const PRICE = 3_290_000

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

/** 50 khách, mỗi người có SKU cuối cùng trong giỏ và một địa chỉ. Tạo hàng loạt cho nhanh. */
async function buyersOf(skuId: string, run: number) {
  const users = await prisma.user.createManyAndReturn({
    data: Array.from({ length: BUYERS }, (_, i) => ({
      email: `buyer-${run}-${i}@example.com`,
      passwordHash: 'not-a-real-hash',
      fullName: `Khách ${i}`,
    })),
    select: { id: true },
  })
  const addresses = await prisma.address.createManyAndReturn({
    data: users.map((user) => ({
      userId: user.id,
      recipientName: 'Người nhận',
      phone: '0901234567',
      province: 'Hà Nội',
      district: 'Quận Ba Đình',
      ward: 'Phường Kim Mã',
      street: '12 Kim Mã',
    })),
    select: { id: true, userId: true },
  })
  const carts = await prisma.cart.createManyAndReturn({
    data: users.map((user) => ({ userId: user.id })),
    select: { id: true },
  })
  await prisma.cartItem.createMany({
    data: carts.map((cart) => ({ cartId: cart.id, skuId, quantity: 1 })),
  })
  return Promise.all(
    addresses.map(async (address) => ({
      addressId: address.id,
      token: await signAccessToken({ userId: address.userId, role: 'CUSTOMER' }, new Date()),
    })),
  )
}

describe('stock contention on POST /api/v1/orders', () => {
  it.each(Array.from({ length: RUNS }, (_, i) => i + 1))(
    'NFR-02: 50 buyers race for the last unit, exactly one wins (run %i)',
    async (run) => {
      const sku = await makeSku({ stock: 1 })
      const buyers = await buyersOf(sku.id, run)

      const results = await Promise.all(
        buyers.map((buyer, i) =>
          request(app)
            .post('/api/v1/orders')
            .set('Authorization', `Bearer ${buyer.token}`)
            .set('Idempotency-Key', `race-${run}-${i}`)
            .send({ addressId: buyer.addressId, expectedTotal: PRICE }),
        ),
      )

      const statuses = results.map((res) => res.status)
      expect(statuses.filter((status) => status === 201)).toHaveLength(1)
      expect(statuses.filter((status) => status === 409)).toHaveLength(BUYERS - 1)
      expect(
        results
          .filter((res) => res.status === 409)
          .every((res) => res.body.code === 'OUT_OF_STOCK'),
      ).toBe(true)
      expect((await prisma.sku.findUniqueOrThrow({ where: { id: sku.id } })).stock).toBe(0)
      expect(await prisma.order.count()).toBe(1)
    },
  )
})
