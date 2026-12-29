import type { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { UNRESOLVED_SUSPECT } from './payment.repository.ts'

// Truy vấn đọc đơn để hiển thị (chi tiết, danh sách, email); ghi và khoá ở order.repository.ts

export const ORDER_DETAIL_SELECT = {
  id: true,
  code: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  subtotal: true,
  shippingFee: true,
  shippingMethod: true,
  total: true,
  promoCode: true,
  discount: true,
  note: true,
  shipRecipientName: true,
  shipPhone: true,
  shipProvince: true,
  shipDistrict: true,
  shipWard: true,
  shipStreet: true,
  cancelledAt: true,
  cancelReason: true,
  trackingCode: true,
  carrier: true,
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
      // Slug hiện tại, không chụp vào đơn: chỉ để mở trang sản phẩm
      sku: { select: { colorway: { select: { product: { select: { slug: true } } } } } },
    },
  },
  payments: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, refundedAt: true, status: true, suspectAt: true },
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
  // Chỉ để biết đơn có đang bị VNPay nghi hay không
  payments: { where: UNRESOLVED_SUSPECT, take: 1, select: { id: true } },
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
