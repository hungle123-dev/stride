import { Prisma } from '../generated/prisma/client.ts'
import type { OrderStatus } from '../models/order-status.ts'
import type { PageWindow } from '../models/page.ts'
import type { PaymentMethod, PaymentStatus } from '../models/payment.ts'
import { prisma } from '../utils/prisma.ts'
import { rethrowUniqueViolation, type Db } from './transaction.repository.ts'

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
  paymentMethod: PaymentMethod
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
const ORDER_UNIQUE = {
  orders_code_key: 'code',
  orders_user_id_idempotency_key_key: 'idempotencyKey',
} as const

/** Đơn đã tạo bằng key này của khách (FR-ORD-04); key của khách khác không liên quan. */
export async function findOrderByIdempotencyKey(
  userId: string,
  idempotencyKey: string,
  db: Db = prisma,
): Promise<{ id: string; requestHash: string } | null> {
  return db.order.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey } },
    select: { id: true, requestHash: true },
  })
}

/** Ghi đơn, các dòng (bản chụp) và dòng lịch sử đầu tiên `→ PENDING` (FR-ORD-11). */
export async function insertOrder(order: NewOrder, db: Db = prisma): Promise<{ id: string }> {
  const { lines, ...fields } = order
  return rethrowUniqueViolation(
    () =>
      db.order.create({
        data: {
          ...fields,
          items: { create: lines },
          history: { create: { toStatus: 'PENDING', changedByUserId: order.userId } },
        },
        select: { id: true },
      }),
    ORDER_UNIQUE,
  )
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

export async function findOrderDetailById(
  id: string,
  db: Db = prisma,
): Promise<OrderDetailRow | null> {
  return db.order.findUnique({ where: { id }, select: ORDER_DETAIL_SELECT })
}

const ORDER_EMAIL_SELECT = {
  ...ORDER_DETAIL_SELECT,
  user: { select: { email: true, fullName: true } },
} as const satisfies Prisma.OrderSelect

export type OrderEmailRow = Prisma.OrderGetPayload<{ select: typeof ORDER_EMAIL_SELECT }>

/** Chi tiết đơn cùng email và tên của chủ đơn, người nhận email thông báo (FR-NTF-02). */
export async function findOrderEmailById(
  id: string,
  db: Db = prisma,
): Promise<OrderEmailRow | null> {
  return db.order.findUnique({ where: { id }, select: ORDER_EMAIL_SELECT })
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
  paymentMethod: true,
  paymentStatus: true,
  total: true,
  createdAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: { productName: true, imageUrl: true, quantity: true },
  },
} as const satisfies Prisma.OrderSelect

export type OrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof SUMMARY_SELECT }>

export async function countOwnedOrders(userId: string, db: Db = prisma): Promise<number> {
  return db.order.count({ where: { userId } })
}

/** Mới nhất trước; `id` (UUIDv7) phân xử khi hai đơn cùng thời điểm. */
export async function findOwnedOrderSummaries(
  userId: string,
  page: PageWindow,
  db: Db = prisma,
): Promise<OrderSummaryRow[]> {
  return db.order.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...page,
    select: SUMMARY_SELECT,
  })
}

export interface OrderForTransition {
  id: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  version: number
  items: { skuId: string; quantity: number }[]
}

export const TRANSITION_SELECT = {
  id: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  version: true,
  items: { select: { skuId: true, quantity: true } },
} as const satisfies Prisma.OrderSelect

/** Đơn của `userId` theo mã, đủ để đổi trạng thái; đơn của người khác coi như không có. */
export async function findOwnedOrderForTransition(
  userId: string,
  code: string,
  db: Db = prisma,
): Promise<OrderForTransition | null> {
  return db.order.findFirst({ where: { code, userId }, select: TRANSITION_SELECT })
}

export interface StatusChange {
  orderId: string
  from: OrderStatus
  to: OrderStatus
  version: number
  /** null: hệ thống đổi (BR-14) */
  changedByUserId: string | null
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
export async function updateOrderStatusIfVersion(
  change: StatusChange,
  db: Db = prisma,
): Promise<boolean> {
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

/**
 * Đánh dấu đã trả; trả false nếu đơn đã PAID từ trước (thu hai lần, cần hoàn một lần). Tăng
 * `version` để một lần huỷ đã đọc đơn lúc chưa trả (job quá hạn) không còn khớp và bỏ qua.
 */
export async function updateOrderPaid(orderId: string, db: Db = prisma): Promise<boolean> {
  const { count } = await db.order.updateMany({
    where: { id: orderId, paymentStatus: 'UNPAID' },
    data: { paymentStatus: 'PAID', version: { increment: 1 } },
  })
  return count === 1
}

/** Đơn online chưa trả, còn chờ, đặt trước `createdBefore` (BR-14); cũ nhất trước. */
export async function findOverdueOnlineOrderIds(
  createdBefore: Date,
  limit: number,
  db: Db = prisma,
): Promise<string[]> {
  const rows = await db.order.findMany({
    where: {
      paymentMethod: 'ONLINE',
      paymentStatus: 'UNPAID',
      status: 'PENDING',
      createdAt: { lt: createdBefore },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true },
  })
  return rows.map((row) => row.id)
}

export async function findOrderForTransition(
  id: string,
  db: Db = prisma,
): Promise<OrderForTransition | null> {
  return db.order.findUnique({ where: { id }, select: TRANSITION_SELECT })
}

export interface OrderPaymentState {
  id: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  createdAt: Date
  total: number
}

const PAYMENT_STATE_SELECT = {
  id: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  createdAt: true,
  total: true,
} as const satisfies Prisma.OrderSelect

/** Đơn của `userId` theo mã; đơn của người khác coi như không có. */
export async function findOwnedOrderPaymentState(
  userId: string,
  code: string,
  db: Db = prisma,
): Promise<OrderPaymentState | null> {
  return db.order.findFirst({ where: { code, userId }, select: PAYMENT_STATE_SELECT })
}

/**
 * Khoá đơn tới hết transaction. Mọi luồng đụng cả đơn lẫn giao dịch (IPN, đối soát, huỷ quá
 * hạn, thanh toán lại) khoá đơn trước rồi mới tới giao dịch, nên không deadlock với nhau.
 */
export async function lockOrder(id: string, db: Db = prisma): Promise<void> {
  await db.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`
}

/** Đọc lại sau khi khoá đơn: hai lần thanh toán lại cùng lúc chạy lần lượt. */
export async function lockOrderPaymentState(
  id: string,
  db: Db = prisma,
): Promise<OrderPaymentState> {
  await lockOrder(id, db)
  return db.order.findUniqueOrThrow({ where: { id }, select: PAYMENT_STATE_SELECT })
}
