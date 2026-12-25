import type { ExportOrderRow } from '../repositories/export.repository.ts'

/** Chữ trong file CSV, giống chữ trên trang quản trị. */
export const STATUS_TEXT: Record<ExportOrderRow['status'], string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã huỷ',
}
export const METHOD_TEXT: Record<ExportOrderRow['paymentMethod'], string> = {
  COD: 'Khi nhận hàng',
  ONLINE: 'Online',
}
export const PAYMENT_TEXT: Record<ExportOrderRow['paymentStatus'], string> = {
  UNPAID: 'Chưa thu',
  PAID: 'Đã thu',
}
