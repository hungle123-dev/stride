import type { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

const SELECT = {
  id: true,
  code: true,
  createdAt: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  subtotal: true,
  discount: true,
  shippingFee: true,
  total: true,
  user: { select: { fullName: true, email: true } },
  returns: { where: { status: 'REFUNDED' }, select: { refundAmount: true } },
} satisfies Prisma.OrderSelect

export type ExportOrderRow = Prisma.OrderGetPayload<{ select: typeof SELECT }>

/** Một lô đơn đặt trong khoảng, cũ trước; `after` là id dòng cuối của lô trước. */
export async function findOrdersToExport(
  { range, after, take }: { range: { gte?: Date; lt?: Date }; after?: string; take: number },
  db: Db = prisma,
): Promise<ExportOrderRow[]> {
  return db.order.findMany({
    where: { createdAt: range },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: SELECT,
    take,
    ...(after !== undefined && { cursor: { id: after }, skip: 1 }),
  })
}
