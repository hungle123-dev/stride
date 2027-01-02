import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'
import { findUserFilter, findUserIds } from '../../../shared/repositories/text-search.repository.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { AdminOrderSort } from '../models/admin-order-sort.ts'
import type { OrderStatus } from '../models/order-status.ts'
import { ORDER_DETAIL_SELECT } from './order-read.repository.ts'
import { CHARGE_SELECT, UNRESOLVED_SUSPECT } from './payment.repository.ts'

export interface AdminOrderFilter {
  status?: OrderStatus
  createdAt: { gte?: Date; lt?: Date }
  q?: string
  /** Chỉ đơn cần hoàn tiền; kèm id các đơn bị thu hai lần */
  refundQueue?: { doubleChargedOrderIds: string[] }
  /** Chỉ đơn có giao dịch bị cổng nghi mà chưa có kết quả, kể cả đơn đã huỷ */
  underReview?: boolean
}

/** Quá số này thì danh sách id không còn lợi: nối với `users` như thường, không cắt bớt kết quả. */
const MAX_MATCHED_USERS = 500

/**
 * Một phần mã đơn, email hay tên khách; tên bỏ dấu, nên "nguyen" ra "Nguyễn" (FR-ADM-09). Tìm khách
 * trước rồi lọc theo `user_id`: `OR` vắt qua hai bảng buộc database nối cả bảng đơn rồi mới lọc.
 */
async function searchOr(q: string, db: Db): Promise<Prisma.OrderWhereInput[]> {
  const ids = await findUserIds(q, MAX_MATCHED_USERS + 1, db)
  const byUser: Prisma.OrderWhereInput =
    ids.length > MAX_MATCHED_USERS ? { user: await findUserFilter(q, db) } : { userId: { in: ids } }
  return [{ code: { contains: escapeLikePattern(q.toUpperCase()) } }, byUser]
}

async function filterWhere(
  { status, createdAt, q, refundQueue, underReview }: AdminOrderFilter,
  db: Db,
): Promise<Prisma.OrderWhereInput> {
  return {
    // Danh sách cần hoàn tiền đè lên bộ lọc trạng thái
    ...(refundQueue === undefined && status !== undefined && { status }),
    ...(refundQueue !== undefined && { AND: [refundWhere(refundQueue.doubleChargedOrderIds)] }),
    ...(underReview === true && { payments: { some: UNRESOLVED_SUSPECT } }),
    createdAt,
    ...(q !== undefined && q !== '' && { OR: await searchOr(q, db) }),
  }
}

/** BR-17, BR-27: đơn huỷ còn giữ tiền, hoặc đơn bị thu hai lần (cùng luật `refundableIds`). */
function refundWhere(doubleChargedOrderIds: string[]): Prisma.OrderWhereInput {
  const held = { status: 'SUCCEEDED', refundedAt: null } as const
  return {
    OR: [{ status: 'CANCELLED', payments: { some: held } }, { id: { in: doubleChargedOrderIds } }],
  }
}

/** Khoản đã thu và khoản đang bị nghi: hai loại nhân viên phải xử lý. */
const MONEY_PAYMENTS = {
  where: { OR: [{ status: 'SUCCEEDED' }, UNRESOLVED_SUSPECT] },
  orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  select: { ...CHARGE_SELECT, status: true, suspectAt: true },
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
  payments: MONEY_PAYMENTS,
} satisfies Prisma.OrderSelect

export type AdminOrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof SUMMARY_SELECT }>

export async function countAdminOrders(filter: AdminOrderFilter, db: Db = prisma): Promise<number> {
  return db.order.count({ where: await filterWhere(filter, db) })
}

// `newest` khớp index (status, created_at DESC) khi lọc theo trạng thái; hoà thì theo id để
// phân trang không lặp hay sót dòng
const ORDER_BY = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  total_desc: [{ total: 'desc' }, { id: 'desc' }],
  total_asc: [{ total: 'asc' }, { id: 'asc' }],
} satisfies Record<AdminOrderSort, Prisma.OrderOrderByWithRelationInput[]>

export async function findAdminOrders(
  filter: AdminOrderFilter,
  { sort, ...page }: PageWindow & { sort: AdminOrderSort },
  db: Db = prisma,
): Promise<AdminOrderSummaryRow[]> {
  return db.order.findMany({
    where: await filterWhere(filter, db),
    select: SUMMARY_SELECT,
    orderBy: ORDER_BY[sort],
    ...page,
  })
}

const ADMIN_DETAIL_SELECT = {
  ...ORDER_DETAIL_SELECT,
  version: true,
  payments: MONEY_PAYMENTS,
  history: {
    ...ORDER_DETAIL_SELECT.history,
    select: { ...ORDER_DETAIL_SELECT.history.select, changedBy: { select: { fullName: true } } },
  },
  returns: { where: { status: 'REFUNDED' }, select: { refundAmount: true } },
  user: { select: { email: true, fullName: true } },
} satisfies Prisma.OrderSelect

export type AdminOrderDetailRow = Prisma.OrderGetPayload<{ select: typeof ADMIN_DETAIL_SELECT }>

export async function findAdminOrderByCode(
  code: string,
  db: Db = prisma,
): Promise<AdminOrderDetailRow | null> {
  return db.order.findUnique({ where: { code }, select: ADMIN_DETAIL_SELECT })
}
