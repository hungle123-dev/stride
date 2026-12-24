import type { Prisma } from '../generated/prisma/client.ts'
import type { OrderStatus } from '../models/order-status.ts'
import type { PageWindow } from '../models/page.ts'
import { prisma } from '../utils/prisma.ts'
import {
  ORDER_DETAIL_SELECT,
  TRANSITION_SELECT,
  type OrderForTransition,
} from './order.repository.ts'
import { CHARGE_SELECT } from './payment.repository.ts'
import type { Db } from './transaction.repository.ts'

export interface AdminOrderFilter {
  status?: OrderStatus
  createdAt: { gte?: Date; lt?: Date }
  q?: string
  /** Chỉ đơn cần hoàn tiền; kèm id các đơn bị thu hai lần */
  refundQueue?: { doubleChargedOrderIds: string[] }
}

function filterWhere({
  status,
  createdAt,
  q,
  refundQueue,
}: AdminOrderFilter): Prisma.OrderWhereInput {
  return {
    // Danh sách cần hoàn tiền đè lên bộ lọc trạng thái
    ...(refundQueue === undefined && status !== undefined && { status }),
    ...(refundQueue !== undefined && { AND: [refundWhere(refundQueue.doubleChargedOrderIds)] }),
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

/** BR-17, BR-27: đơn huỷ còn giữ tiền, hoặc đơn bị thu hai lần (cùng luật `refundableIds`). */
function refundWhere(doubleChargedOrderIds: string[]): Prisma.OrderWhereInput {
  const held = { status: 'SUCCEEDED', refundedAt: null } as const
  return {
    OR: [{ status: 'CANCELLED', payments: { some: held } }, { id: { in: doubleChargedOrderIds } }],
  }
}

const CHARGES = {
  where: { status: 'SUCCEEDED' },
  orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  select: CHARGE_SELECT,
} satisfies Prisma.PaymentFindManyArgs

const SUMMARY_SELECT = {
  code: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  total: true,
  createdAt: true,
  user: { select: { email: true, fullName: true } },
  items: { select: { quantity: true } },
  payments: CHARGES,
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
  payments: CHARGES,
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
