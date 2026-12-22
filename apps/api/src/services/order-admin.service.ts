import type { Money } from '../models/money.ts'
import { toMoney } from '../models/money.ts'
import { allowedTransitions, type OrderStatus } from '../models/order-status.ts'
import { toPage, type Page } from '../models/page.ts'
import { vietnamDayRange } from '../models/vietnam-day.ts'
import {
  countAdminOrders,
  findAdminOrderByCode,
  findAdminOrders,
  type AdminOrderFilter,
  type AdminOrderSummaryRow,
} from '../repositories/order-admin.repository.ts'
import { AppError } from '../utils/app-error.ts'
import type { AdminOrderListQuery } from '../validators/order-admin.schema.ts'
import { toOrderDetail, type OrderDetail } from './order.service.ts'

interface Customer {
  email: string
  fullName: string
}

/** Một dòng trong danh sách đơn của nhân viên (FR-ADM-05). */
export interface AdminOrderSummary {
  code: string
  status: OrderStatus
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
  const { status, from, to, q, page, limit } = query
  const filter: AdminOrderFilter = {
    ...(status !== undefined && { status }),
    ...(q !== undefined && { q }),
    createdAt: vietnamDayRange(from, to),
  }
  const [total, rows] = await Promise.all([
    countAdminOrders(filter),
    findAdminOrders(filter, { skip: (page - 1) * limit, take: limit }),
  ])
  return toPage(rows.map(toAdminSummary), { page, limit }, total)
}

export async function getAdminOrder(code: string): Promise<AdminOrderDetail> {
  const row = await findAdminOrderByCode(code)
  if (row === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy đơn hàng.' })
  return {
    ...toOrderDetail(row),
    version: row.version,
    customer: row.user,
    allowedTransitions: allowedTransitions(row.status, 'ADMIN'),
  }
}

function toAdminSummary(row: AdminOrderSummaryRow): AdminOrderSummary {
  return {
    code: row.code,
    status: row.status,
    total: toMoney(row.total),
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    customer: row.user,
    createdAt: row.createdAt,
  }
}
