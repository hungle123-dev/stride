import { toMoney, type Money } from '../models/money.ts'
import { toOrderDetail, type OrderDetail } from '../models/order-detail.ts'
import { allowedTransitions, type OrderStatus } from '../models/order-status.ts'
import { pageWindow, toPage, type Page } from '../models/page.ts'
import { awaitsPayment, type PaymentMethod, type PaymentStatus } from '../models/payment.ts'
import { vietnamDayRange } from '../models/vietnam-day.ts'
import {
  countAdminOrders,
  findAdminOrderByCode,
  findAdminOrders,
  type AdminOrderFilter,
  type AdminOrderSummaryRow,
} from '../repositories/order-admin.repository.ts'
import { notFound } from '../utils/app-error.ts'
import type { AdminOrderListQuery } from '../validators/order-admin.schema.ts'
import { PAYMENT_TTL_MS } from './order.service.ts'

interface Customer {
  email: string
  fullName: string
}

/** Một dòng trong danh sách đơn của nhân viên (FR-ADM-05). */
export interface AdminOrderSummary {
  code: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  total: Money
  itemCount: number
  customer: Customer
  createdAt: Date
}

export interface AdminOrderDetail extends OrderDetail {
  /** Gửi lại khi chuyển trạng thái (FR-ADM-07) */
  version: number
  customer: Customer
  /** Trạng thái nhân viên chuyển tới được, theo SRS mục 3.1 */
  allowedTransitions: OrderStatus[]
}

/** FR-ADM-05: lọc theo trạng thái, ngày đặt (giờ Việt Nam), mã đơn hoặc email; mới nhất trước. */
export async function listAdminOrders(
  query: AdminOrderListQuery,
): Promise<Page<AdminOrderSummary>> {
  const { status, from, to, q, needsRefund, page, limit } = query
  const filter: AdminOrderFilter = {
    ...(status !== undefined && { status }),
    ...(q !== undefined && { q }),
    ...(needsRefund !== undefined && { needsRefund }),
    createdAt: vietnamDayRange(from, to),
  }
  const [total, rows] = await Promise.all([
    countAdminOrders(filter),
    findAdminOrders(filter, pageWindow({ page, limit })),
  ])
  return toPage(rows.map(toAdminSummary), { page, limit }, total)
}

export async function getAdminOrder(code: string): Promise<AdminOrderDetail> {
  const row = await findAdminOrderByCode(code)
  if (row === null) throw notFound('đơn hàng')
  return {
    ...toOrderDetail(row, PAYMENT_TTL_MS),
    version: row.version,
    customer: row.user,
    // BR-18: nút xác nhận chỉ hiện khi đơn online đã trả
    allowedTransitions: allowedTransitions(row.status, 'ADMIN').filter(
      (to) => to !== 'CONFIRMED' || !awaitsPayment(row),
    ),
  }
}

function toAdminSummary(row: AdminOrderSummaryRow): AdminOrderSummary {
  return {
    code: row.code,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    total: toMoney(row.total),
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    customer: row.user,
    createdAt: row.createdAt,
  }
}
