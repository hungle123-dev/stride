import { PAYMENT_TTL_MS } from '../../../config.ts'
import { notFound } from '../../../shared/infra/app-error.ts'
import { toMoney, type Money } from '../../../shared/models/money.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { vietnamDayRange } from '../../../shared/models/vietnam-day.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { AdminOrderListQuery } from '../http/order-admin.schema.ts'
import { toOrderDetail, type OrderDetail } from '../models/order-detail.ts'
import { allowedTransitions, type OrderStatus } from '../models/order-status.ts'
import { awaitsPayment, type PaymentMethod, type PaymentStatus } from '../models/payment.ts'
import { refundableIds } from '../models/refund.ts'
import {
  countAdminOrders,
  findAdminOrderByCode,
  findAdminOrders,
  type AdminOrderFilter,
  type AdminOrderSummaryRow,
} from '../repositories/order-admin.repository.ts'
import { findDoubleChargedOrderIds, type ChargeRow } from '../repositories/payment.repository.ts'
import { countReturns } from '../repositories/return.repository.ts'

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
  /** BR-17, BR-27: còn tiền phải hoàn cho khách */
  needsRefund: boolean
  /** Cổng nghi ngờ một khoản đã trừ tiền, chưa có kết quả cuối */
  suspectedCharge: boolean
}

export interface AdminOrderDetail extends OrderDetail {
  history: (OrderDetail['history'][number] & { actor: string | null })[]
  /** Gửi lại khi chuyển trạng thái (FR-ADM-07) */
  version: number
  customer: Customer
  /** Trạng thái nhân viên chuyển tới được, theo SRS mục 3.1 */
  allowedTransitions: OrderStatus[]
  needsRefund: boolean
  /** VNPay đã trừ tiền nhưng nghi ngờ, chưa có kết quả cuối: kiểm ở cổng trước khi xử lý đơn */
  suspectedCharge: boolean
  /** Các khoản bị nghi, để ghi kết quả sau khi kiểm ở cổng */
  suspectPayments: { id: string; amount: number; createdAt: Date }[]
  /** Tiền đã hoàn qua yêu cầu đổi trả; 0 nếu không có */
  returnRefunded: number
  /** Các khoản đã thu; rỗng với đơn COD hay chưa trả */
  payments: (ChargeRow & { needsRefund: boolean })[]
}

/** FR-ADM-05: lọc theo trạng thái, ngày đặt (giờ Việt Nam), mã đơn, email hay tên; mặc định mới nhất trước. */
export async function listAdminOrders(
  query: AdminOrderListQuery,
): Promise<Page<AdminOrderSummary>> {
  const { status, from, to, q, needsRefund, underReview, sort, page, limit } = query
  const filter: AdminOrderFilter = {
    ...(status !== undefined && { status }),
    ...(q !== undefined && { q }),
    ...(needsRefund && {
      refundQueue: { doubleChargedOrderIds: await findDoubleChargedOrderIds() },
    }),
    ...(underReview && { underReview }),
    createdAt: vietnamDayRange(from, to),
  }
  const [total, rows] = await Promise.all([
    countAdminOrders(filter),
    findAdminOrders(filter, { sort, ...pageWindow({ page, limit }) }),
  ])
  return toPage(rows.map(toAdminSummary), { page, limit }, total)
}

export async function getAdminOrder(code: string, db?: Db): Promise<AdminOrderDetail> {
  const row = await findAdminOrderByCode(code, db)
  if (row === null) throw notFound('đơn hàng')
  const { charges, suspects } = splitPayments(row.payments)
  const refundable = refundableIds(row.status, charges)
  return {
    ...toOrderDetail(row, PAYMENT_TTL_MS),
    needsRefund: refundable.size > 0,
    suspectedCharge: suspects.length > 0,
    suspectPayments: suspects.map(({ id, amount, createdAt }) => ({ id, amount, createdAt })),
    // Người thao tác chỉ trả cho nhân viên; hệ thống tự đổi thì null (BR-14)
    history: row.history.map(({ changedBy, ...entry }) => ({
      ...entry,
      actor: changedBy?.fullName ?? null,
    })),
    returnRefunded: row.returns.reduce((sum, request) => sum + request.refundAmount, 0),
    payments: charges.map((charge) => ({ ...charge, needsRefund: refundable.has(charge.id) })),
    version: row.version,
    customer: row.user,
    // BR-18: nút xác nhận chỉ hiện khi đơn online đã trả
    allowedTransitions: allowedTransitions(row.status, 'STAFF').filter(
      (to) => to !== 'CONFIRMED' || !awaitsPayment(row),
    ),
  }
}

/** Khoản đã thu (bỏ hai cột chỉ dùng để phân loại) và khoản đang bị nghi. */
function splitPayments(payments: AdminOrderSummaryRow['payments']) {
  const charges: ChargeRow[] = []
  const suspects: ChargeRow[] = []
  for (const { status, suspectAt: _, ...payment } of payments) {
    if (status === 'SUCCEEDED') charges.push(payment)
    else suspects.push(payment)
  }
  return { charges, suspects }
}

function toAdminSummary(row: AdminOrderSummaryRow): AdminOrderSummary {
  const { charges, suspects } = splitPayments(row.payments)
  return {
    code: row.code,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    total: toMoney(row.total),
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    customer: row.user,
    createdAt: row.createdAt,
    needsRefund: refundableIds(row.status, charges).size > 0,
    suspectedCharge: suspects.length > 0,
  }
}

/**
 * Việc đang chờ nhân viên (ADM-08): đơn chờ xác nhận, đơn còn tiền phải hoàn, và yêu cầu trả
 * hàng chờ duyệt hay chờ hoàn tiền (đã duyệt thì đang chờ khách gửi hàng).
 */
export async function countOrderQueue() {
  // Lần lượt, không song song: nơi gọi (tổng quan) giới hạn số kết nối mình chiếm
  const doubleChargedOrderIds = await findDoubleChargedOrderIds()
  const pendingOrders = await countAdminOrders({ status: 'PENDING', createdAt: {} })
  const needsRefund = await countAdminOrders({
    refundQueue: { doubleChargedOrderIds },
    createdAt: {},
  })
  const underReview = await countAdminOrders({ underReview: true, createdAt: {} })
  const openReturns = (await countReturns('REQUESTED')) + (await countReturns('RECEIVED'))
  return { pendingOrders, needsRefund, underReview, openReturns }
}
