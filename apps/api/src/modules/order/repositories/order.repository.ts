import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { CarrierCode } from '../../../shared/models/carrier.ts'
import type { ShippingMethod } from '../../../shared/models/shipping.ts'
import {
  rethrowUniqueViolation,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import type { OrderStatus } from '../models/order-status.ts'
import type { PaymentMethod, PaymentStatus } from '../models/payment.ts'
import { UNRESOLVED_SUSPECT } from './payment.repository.ts'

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
  shippingMethod: ShippingMethod
  subtotal: number
  shippingFee: number
  total: number
  promoCode: string | null
  discount: number
  shipRecipientName: string
  shipPhone: string
  shipProvince: string
  shipDistrict: string
  shipWard: string
  shipStreet: string
  note: string | null
  idempotencyKey: string
  requestHash: string
  /** Đơn mua ở đợt mở bán (FR-DROP-03) */
  dropId?: string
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

/** Kể cả đơn đã huỷ: mỗi tài khoản chỉ một lần mỗi đợt (ADR-0026). */
export async function countDropOrders(
  dropId: string,
  userId: string,
  db: Db = prisma,
): Promise<number> {
  return db.order.count({ where: { dropId, userId } })
}

export async function countPendingCodOrders(userId: string, db: Db = prisma): Promise<number> {
  return db.order.count({ where: { userId, paymentMethod: 'COD', status: 'PENDING' } })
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

export interface OrderForTransition {
  id: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  version: number
  promoCode: string | null
  trackingCode: string | null
  carrier: CarrierCode | null
  items: { skuId: string; quantity: number }[]
}

const TRANSITION_SELECT = {
  id: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  version: true,
  promoCode: true,
  trackingCode: true,
  carrier: true,
  items: { select: { skuId: true, quantity: true } },
} as const satisfies Prisma.OrderSelect

/**
 * Đơn đủ để đổi trạng thái. Luồng của khách tìm bằng `{ code, userId }`: đơn của người khác coi
 * như không có (FR-ORD-09).
 */
async function findOrderForTransition(
  where: { id: string } | { code: string; userId?: string },
  db: Db = prisma,
): Promise<OrderForTransition | null> {
  return db.order.findFirst({ where, select: TRANSITION_SELECT })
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
  trackingCode?: string | undefined
  carrier?: CarrierCode | undefined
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
      ...(change.trackingCode !== undefined && { trackingCode: change.trackingCode }),
      ...(change.carrier !== undefined && { carrier: change.carrier }),
    },
  })
  return count === 1
}

/** Người gọi đã khoá đơn; tăng `version` để ai đang xem mã cũ phải tải lại. */
export async function updateTracking(
  orderId: string,
  shipment: { trackingCode: string; carrier: CarrierCode | null },
  db: Db = prisma,
): Promise<void> {
  await db.order.update({
    where: { id: orderId },
    data: { ...shipment, version: { increment: 1 } },
  })
}

export async function insertStatusHistory(change: StatusChange, db: Db = prisma): Promise<void> {
  await db.orderStatusHistory.create({
    data: {
      orderId: change.orderId,
      fromStatus: change.from,
      toStatus: change.to,
      changedByUserId: change.changedByUserId,
      reason: change.reason,
    },
  })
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
      // Tiền có thể đã bị trừ: không tự huỷ, để đơn nằm lại hàng chờ cho nhân viên kiểm ở cổng
      payments: { none: UNRESOLVED_SUSPECT },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true },
  })
  return rows.map((row) => row.id)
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
export async function lockOrderById(id: string, db: Db = prisma): Promise<void> {
  await db.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR NO KEY UPDATE`
}

/** Khoá đơn rồi mới đọc, để mọi kiểm tra sau đó thấy trạng thái sẽ không bị ai đổi. */
export async function lockOrder(
  where: { code: string; userId?: string } | { id: string },
  db: Db,
): Promise<OrderForTransition | null> {
  const found = await db.order.findFirst({ where, select: { id: true } })
  if (found === null) return null
  await lockOrderById(found.id, db)
  return findOrderForTransition({ id: found.id }, db)
}

/** Đọc lại sau khi khoá đơn: hai lần thanh toán lại cùng lúc chạy lần lượt. */
export async function lockOrderPaymentState(
  id: string,
  db: Db = prisma,
): Promise<OrderPaymentState> {
  await lockOrderById(id, db)
  return db.order.findUniqueOrThrow({ where: { id }, select: PAYMENT_STATE_SELECT })
}
