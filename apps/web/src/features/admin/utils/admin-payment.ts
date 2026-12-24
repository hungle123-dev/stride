import type { OrderDetail } from '@/features/orders/index.ts'

type PaymentFields = Pick<OrderDetail, 'status' | 'paymentMethod' | 'paymentStatus'>

/** BR-17: đơn đã huỷ mà tiền đã về, nhân viên phải hoàn tay ở cổng. */
export function needsRefund(order: PaymentFields): boolean {
  return order.status === 'CANCELLED' && order.paymentStatus === 'PAID'
}

/** Trạng thái thu tiền cho nhân viên, theo phương thức (WEB-23). */
export function adminPaymentLabel(order: PaymentFields): string {
  if (needsRefund(order)) return 'Đã thu tiền, cần hoàn tiền'
  if (order.paymentStatus === 'PAID') return 'Đã thu tiền'
  // BR-18: đơn online chưa trả thì chưa xác nhận được
  return order.paymentMethod === 'ONLINE' ? 'Khách chưa trả online' : 'Chưa thu tiền'
}

export const PAYMENT_METHOD_SHORT: Record<OrderDetail['paymentMethod'], string> = {
  COD: 'COD',
  ONLINE: 'VNPay',
}
