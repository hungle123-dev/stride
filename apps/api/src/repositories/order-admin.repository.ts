import type { Prisma } from '../generated/prisma/client.ts'
import type { OrderStatus } from '../models/order-status.ts'
import type { PageWindow } from '../models/page.ts'
import { prisma } from '../utils/prisma.ts'
import {
  ORDER_DETAIL_SELECT,
  TRANSITION_SELECT,
  type OrderForTransition,
} from './order.repository.ts'
import type { Db } from './transaction.repository.ts'

export interface AdminOrderFilter {
  status?: OrderStatus
  createdAt: { gte?: Date; lt?: Date }
  q?: string
  needsRefund?: true
}

function filterWhere({
  status,
  createdAt,
  q,
  needsRefund,
}: AdminOrderFilter): Prisma.OrderWhereInput {
  return {
    ...(status !== undefined && { status }),
    // BR-17: cần hoàn tiền là đơn đã huỷ mà đã thu tiền; đè lên bộ lọc trạng thái
    ...(needsRefund === true && { status: 'CANCELLED', paymentStatus: 'PAID' }),
    createdAt,
    ...(q !== undefined &&
      q !== '' && {
        OR: [
          { code: { contains: q.toUpperCase() } },
          { user: { email: { contains: q, mode: 'insensitive' } } },
        ],
      }),
  }
}

const SUMMARY_SELECT = {
  code: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  total: true,
  createdAt: true,
  user: { select: { email: true, fullName: true } },
  items: { select: { quantity: true } },
} satisfies Prisma.OrderSelect

export type AdminOrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof SUMMARY_SELECT }>

export async function countAdminOrders(filter: AdminOrderFilter, db: Db = prisma): Promise<number> {
  return db.order.count({ where: filterWhere(filter) })
}

/** Mới nhất trước; khớp index (status, created_at DESC) khi lọc theo trạng thái. */
export async function findAdminOrders(
  filter: AdminOrderFilter,
  page: PageWindow,
  db: Db = prisma,
): Promise<AdminOrderSummaryRow[]> {
  return db.order.findMany({
    where: filterWhere(filter),
    select: SUMMARY_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...page,
  })
}

const ADMIN_DETAIL_SELECT = {
  ...ORDER_DETAIL_SELECT,
  version: true,
  user: { select: { email: true, fullName: true } },
} satisfies Prisma.OrderSelect

export type AdminOrderDetailRow = Prisma.OrderGetPayload<{ select: typeof ADMIN_DETAIL_SELECT }>

export async function findAdminOrderByCode(
  code: string,
  db: Db = prisma,
): Promise<AdminOrderDetailRow | null> {
  return db.order.findUnique({ where: { code }, select: ADMIN_DETAIL_SELECT })
}

/** Đơn của bất kỳ khách nào theo mã, đủ để nhân viên đổi trạng thái. */
export async function findOrderForTransition(
  code: string,
  db: Db = prisma,
): Promise<OrderForTransition | null> {
  return db.order.findUnique({ where: { code }, select: TRANSITION_SELECT })
}
