import { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../utils/prisma.ts'
import type { OrderStatus } from '../models/order-status.ts'
import type { Db } from './transaction.repository.ts'

export interface NewOrderLine {
  skuId: string
  productName: string
  colorwayName: string
  styleCode: string
  size: string
  imageUrl: string | null
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface NewOrder {
  code: string
  userId: string
  subtotal: number
  shippingFee: number
  total: number
  shipRecipientName: string
  shipPhone: string
  shipProvince: string
  shipDistrict: string
  shipWard: string
  shipStreet: string
  note: string | null
  idempotencyKey: string
  requestHash: string
  lines: NewOrderLine[]
}

/** Mã đơn hoặc Idempotency-Key đã có; service quyết định sinh mã khác hay trả đơn cũ. */
export class DuplicateOrderError extends Error {
  override name = 'DuplicateOrderError'
  readonly field: 'code' | 'idempotencyKey'

  constructor(field: 'code' | 'idempotencyKey') {
    super(`Duplicate order ${field}`)
    this.field = field
  }
}

/**
 * Trừ kho nếu còn đủ (04-database mục 5): điều kiện `stock >= qty` nằm trong câu UPDATE nên
 * hai đơn cùng lúc không trừ quá số còn lại. false nếu không đủ.
 */
export async function decrementStock(skuId: string, quantity: number, db: Db): Promise<boolean> {
  const updated = await db.$executeRaw`
    UPDATE skus
    SET stock = stock - ${quantity}, version = version + 1, updated_at = now()
    WHERE id = ${skuId}::uuid AND stock >= ${quantity}
  `
  return updated === 1
}

export async function findStocks(skuIds: string[], db: Db): Promise<Map<string, number>> {
  const rows = await db.sku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, stock: true },
  })
  return new Map(rows.map((row) => [row.id, row.stock]))
}

/** Đơn đã tạo bằng key này của khách (FR-ORD-04); key của khách khác không liên quan. */
export async function findOrderByIdempotencyKey(
  userId: string,
  idempotencyKey: string,
  db: Db,
): Promise<{ id: string; requestHash: string } | null> {
  return db.order.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey } },
    select: { id: true, requestHash: true },
  })
}

/** Ghi đơn, các dòng (bản chụp) và dòng lịch sử đầu tiên `→ PENDING` (FR-ORD-11). */
export async function insertOrder(order: NewOrder, db: Db): Promise<{ id: string }> {
  const { lines, ...fields } = order
  try {
    return await db.order.create({
      data: {
        ...fields,
        items: { create: lines },
        history: { create: { toStatus: 'PENDING', changedByUserId: order.userId } },
      },
      select: { id: true },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const target = JSON.stringify(error.meta ?? {})
      throw new DuplicateOrderError(target.includes('idempotency_key') ? 'idempotencyKey' : 'code')
    }
    throw error
  }
}

export const ORDER_DETAIL_SELECT = {
  id: true,
  code: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  subtotal: true,
  shippingFee: true,
  total: true,
  note: true,
  shipRecipientName: true,
  shipPhone: true,
  shipProvince: true,
  shipDistrict: true,
  shipWard: true,
  shipStreet: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: {
      skuId: true,
      productName: true,
      colorwayName: true,
      styleCode: true,
      size: true,
      imageUrl: true,
      unitPrice: true,
      quantity: true,
      lineTotal: true,
    },
  },
  history: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { fromStatus: true, toStatus: true, reason: true, createdAt: true },
  },
} as const satisfies Prisma.OrderSelect

export type OrderDetailRow = Prisma.OrderGetPayload<{ select: typeof ORDER_DETAIL_SELECT }>

export async function findOrderDetailById(id: string, db: Db): Promise<OrderDetailRow | null> {
  return db.order.findUnique({ where: { id }, select: ORDER_DETAIL_SELECT })
}

/** Chỉ tìm trong đơn của `userId`: đơn của người khác coi như không tồn tại (FR-ORD-09). */
export async function findOwnedOrderDetail(
  userId: string,
  code: string,
  db: Db = prisma,
): Promise<OrderDetailRow | null> {
  return db.order.findFirst({ where: { code, userId }, select: ORDER_DETAIL_SELECT })
}

const SUMMARY_SELECT = {
  code: true,
  status: true,
  total: true,
  createdAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: { productName: true, imageUrl: true, quantity: true },
  },
} as const satisfies Prisma.OrderSelect

export type OrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof SUMMARY_SELECT }>

export async function countOrders(userId: string): Promise<number> {
  return prisma.order.count({ where: { userId } })
}

/** Mới nhất trước; `id` (UUIDv7) phân xử khi hai đơn cùng thời điểm. */
export async function findOrderSummaries(
  userId: string,
  { offset, limit }: { offset: number; limit: number },
): Promise<OrderSummaryRow[]> {
  return prisma.order.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: offset,
    take: limit,
    select: SUMMARY_SELECT,
  })
}

export interface OrderForTransition {
  id: string
  status: OrderStatus
  version: number
  items: { skuId: string; quantity: number }[]
}

export const TRANSITION_SELECT = {
  id: true,
  status: true,
  version: true,
  items: { select: { skuId: true, quantity: true } },
} as const satisfies Prisma.OrderSelect

/** Đơn của `userId` theo mã, đủ để đổi trạng thái; đơn của người khác coi như không có. */
export async function findOwnedOrderForTransition(
  userId: string,
  code: string,
  db: Db,
): Promise<OrderForTransition | null> {
  return db.order.findFirst({ where: { code, userId }, select: TRANSITION_SELECT })
}

export interface StatusChange {
  orderId: string
  from: OrderStatus
  to: OrderStatus
  version: number
  changedByUserId: string
  reason: string | null
  /** Có khi `to` là CANCELLED (CHECK `orders_cancelled_at_matches_status`). */
  cancelledAt: Date | null
  /** BR-12: đơn COD được trả tiền khi giao xong */
  paid: boolean
}

/**
 * Đổi trạng thái nếu đơn vẫn đúng trạng thái và `version` đã đọc (khoá lạc quan, FR-ADM-07).
 * Hai yêu cầu cùng lúc: yêu cầu sau chờ khoá dòng, rồi PostgreSQL kiểm lại WHERE trên bản đã
 * commit, thấy không còn khớp nên không sửa gì. false khi đơn đã đổi trước đó.
 */
export async function changeOrderStatus(change: StatusChange, db: Db): Promise<boolean> {
  const { count } = await db.order.updateMany({
    where: { id: change.orderId, status: change.from, version: change.version },
    data: {
      status: change.to,
      version: { increment: 1 },
      cancelledAt: change.cancelledAt,
      cancelReason: change.cancelledAt === null ? null : change.reason,
      ...(change.paid && { paymentStatus: 'PAID' }),
    },
  })
  if (count === 0) return false
  await db.orderStatusHistory.create({
    data: {
      orderId: change.orderId,
      fromStatus: change.from,
      toStatus: change.to,
      changedByUserId: change.changedByUserId,
      reason: change.reason,
    },
  })
  return true
}

/** Cộng trả kho khi huỷ đơn (BR-09). */
export async function restock(skuId: string, quantity: number, db: Db): Promise<void> {
  await db.$executeRaw`
    UPDATE skus
    SET stock = stock + ${quantity}, version = version + 1, updated_at = now()
    WHERE id = ${skuId}::uuid
  `
}
