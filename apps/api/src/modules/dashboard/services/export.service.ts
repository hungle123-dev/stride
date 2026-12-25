import { vietnamDayRange, vietnamTime } from '../../../shared/models/vietnam-day.ts'
import type { ExportRangeQuery } from '../http/export.schema.ts'
import { CSV_BOM, csvLine } from '../models/csv.ts'
import { findOrdersToExport, type ExportOrderRow } from '../repositories/export.repository.ts'
import { findDailySales } from '../repositories/sales.repository.ts'

const BATCH = 500

/** Chữ trong file CSV, giống chữ trên trang quản trị. */
const STATUS_TEXT: Record<ExportOrderRow['status'], string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã huỷ',
}
const METHOD_TEXT: Record<ExportOrderRow['paymentMethod'], string> = {
  COD: 'Khi nhận hàng',
  ONLINE: 'Online',
}
const PAYMENT_TEXT: Record<ExportOrderRow['paymentStatus'], string> = {
  UNPAID: 'Chưa thu',
  PAID: 'Đã thu',
}

const ORDER_HEADER = [
  'Mã đơn',
  'Ngày đặt',
  'Trạng thái',
  'Cách trả',
  'Thanh toán',
  'Khách',
  'Email',
  'Tiền hàng',
  'Giảm giá',
  'Phí giao',
  'Tổng',
  'Hoàn do đổi trả',
]

const orderLine = (order: ExportOrderRow) =>
  csvLine([
    order.code,
    vietnamTime(order.createdAt),
    STATUS_TEXT[order.status],
    METHOD_TEXT[order.paymentMethod],
    PAYMENT_TEXT[order.paymentStatus],
    order.user.fullName,
    order.user.email,
    order.subtotal,
    order.discount,
    order.shippingFee,
    order.total,
    order.returns.reduce((sum, request) => sum + request.refundAmount, 0),
  ])

/** FR-ADM-16: đơn đặt trong khoảng. Đọc theo lô, trả từng đoạn để không giữ cả năm trong bộ nhớ. */
export async function* exportOrders({ from, to }: ExportRangeQuery): AsyncGenerator<string> {
  yield CSV_BOM + csvLine(ORDER_HEADER)
  const range = vietnamDayRange(from, to)
  let after: string | undefined
  for (;;) {
    const rows = await findOrdersToExport({
      range,
      take: BATCH,
      ...(after !== undefined && { after }),
    })
    if (rows.length > 0) yield rows.map(orderLine).join('')
    if (rows.length < BATCH) return
    after = rows.at(-1)!.id
  }
}

/** FR-ADM-16: doanh thu (BR-25) theo ngày giao. */
export async function* exportRevenue({ from, to }: ExportRangeQuery): AsyncGenerator<string> {
  yield CSV_BOM + csvLine(['Ngày giao', 'Số đơn', 'Doanh thu'])
  const { gte, lt } = vietnamDayRange(from, to)
  const days = await findDailySales(gte!, lt)
  yield days.map((day) => csvLine([day.date, day.orders, day.revenue])).join('')
}
