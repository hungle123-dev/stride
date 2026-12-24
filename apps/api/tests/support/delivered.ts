import { prisma } from '../../src/shared/infra/prisma.ts'
import { makeOrder, makeSku } from './factories.ts'

interface Delivered {
  skuId?: string
  quantity?: number
  unitPrice?: number
  discount?: number
  shippingFee?: number
  deliveredAt?: Date
}

/** Đơn đã giao lúc `deliveredAt`, một dòng `quantity` × `unitPrice`; doanh thu và bán chạy đọc từ đây. */
export async function makeDeliveredOrder({
  skuId,
  quantity = 1,
  unitPrice = 1_000_000,
  discount = 0,
  shippingFee = 0,
  deliveredAt = new Date(),
}: Delivered = {}) {
  const id = skuId ?? (await makeSku()).id
  const subtotal = unitPrice * quantity
  const order = await makeOrder(
    {
      status: 'DELIVERED',
      paymentStatus: 'PAID',
      subtotal,
      discount,
      shippingFee,
      total: subtotal - discount + shippingFee,
    },
    { skuId: id },
  )
  await prisma.orderItem.updateMany({
    where: { orderId: order.id },
    data: { quantity, unitPrice, lineTotal: subtotal },
  })
  await prisma.orderStatusHistory.create({
    data: {
      orderId: order.id,
      fromStatus: 'SHIPPING',
      toStatus: 'DELIVERED',
      createdAt: deliveredAt,
    },
  })
  return order
}
