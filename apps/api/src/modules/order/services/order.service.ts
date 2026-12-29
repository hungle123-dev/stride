import { PAYMENT_TTL_MS } from '../../../config.ts'
import { notFound } from '../../../shared/infra/app-error.ts'
import { toMoney, type Money } from '../../../shared/models/money.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { OrderListQuery } from '../http/order.schema.ts'
import { toOrderDetail, type OrderDetail } from '../models/order-detail.ts'
import type { OrderStatus } from '../models/order-status.ts'
import { paymentDueAt, type PaymentMethod, type PaymentStatus } from '../models/payment.ts'
import {
  countOwnedOrders,
  findOrderDetailById,
  findOwnedOrderDetail,
  findOwnedOrderSummaries,
  type OrderSummaryRow,
} from '../repositories/order-read.repository.ts'

// Worker email đọc lại đơn lúc gửi (BR-11)
export { findOrderEmailById } from '../repositories/order-read.repository.ts'

/** Một dòng trong "Đơn của tôi" (FR-ORD-08). */
export interface OrderSummary {
  code: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  paymentDueAt: Date | null
  total: Money
  /** Tổng số món trong đơn. */
  itemCount: number
  /** Món đầu tiên, để danh sách có tên và ảnh. */
  firstItem: { productName: string; imageUrl: string | null }
  createdAt: Date
}

/** Chi tiết đơn theo `id`, để đọc lại ngay sau khi ghi (đặt hàng, huỷ đơn) trong cùng transaction. */
export async function getOrderDetail(id: string, db?: Db): Promise<OrderDetail> {
  const row = await findOrderDetailById(id, db)
  if (row === null) throw notFound('đơn hàng')
  return toOrderDetail(row, PAYMENT_TTL_MS)
}

/** Đơn của khách, mới nhất trước (FR-ORD-08). */
export async function listMyOrders(
  userId: string,
  { page, limit }: OrderListQuery,
): Promise<Page<OrderSummary>> {
  const [total, rows] = await Promise.all([
    countOwnedOrders(userId),
    findOwnedOrderSummaries(userId, pageWindow({ page, limit })),
  ])
  return toPage(rows.map(toOrderSummary), { page, limit }, total)
}

/**
 * Chi tiết một đơn của khách (FR-ORD-08, 11). Đơn của người khác trả 404 chứ không 403, để
 * không lộ việc mã đơn đó tồn tại (FR-ORD-09). Đơn đọc từ bản chụp nên sản phẩm đã ẩn vẫn
 * hiện bình thường (BR-13).
 */
export async function getMyOrder(userId: string, code: string): Promise<OrderDetail> {
  const row = await findOwnedOrderDetail(userId, code)
  if (row === null) throw notFound('đơn hàng')
  return toOrderDetail(row, PAYMENT_TTL_MS)
}

function toOrderSummary(row: OrderSummaryRow): OrderSummary {
  const [first] = row.items
  return {
    code: row.code,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    // Đơn đang bị nghi được giữ lại, không có hạn trả
    paymentDueAt: row.payments.length > 0 ? null : paymentDueAt(row, PAYMENT_TTL_MS),
    total: toMoney(row.total),
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    // Đơn luôn có ít nhất một dòng: đặt hàng từ chối giỏ rỗng (FR-ORD-07).
    firstItem: { productName: first?.productName ?? '', imageUrl: first?.imageUrl ?? null },
    createdAt: row.createdAt,
  }
}
