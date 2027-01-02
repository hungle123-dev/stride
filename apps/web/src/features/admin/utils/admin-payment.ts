import type { OrderDetail } from '@/features/orders/index.ts'

type PaymentFields = Pick<OrderDetail, 'status' | 'paymentMethod' | 'paymentStatus'> & {
  /** BR-27, do API tính */
  needsRefund: boolean
  /** FR-PAY-09: có khoản VNPay nghi ngờ */
  suspectedCharge: boolean
}

/** Đơn có khoản tiền đang chờ nhân viên: phải hoàn, hoặc phải kiểm ở VNPay. */
export const needsMoneyWork = (order: Pick<PaymentFields, 'needsRefund' | 'suspectedCharge'>) =>
  order.needsRefund || order.suspectedCharge

/** Trạng thái thu tiền cho nhân viên, theo phương thức (WEB-23). */
export function adminPaymentLabel(order: PaymentFields): string {
  if (order.needsRefund) return 'Đã thu tiền, cần hoàn tiền'
  if (order.suspectedCharge) return 'VNPay nghi ngờ, chờ kiểm'
  if (order.status === 'CANCELLED' && order.paymentStatus === 'PAID') return 'Đã hoàn tiền'
  if (order.paymentStatus === 'PAID') return 'Đã thu tiền'
  // BR-18: đơn online chưa trả thì chưa xác nhận được
  return order.paymentMethod === 'ONLINE' ? 'Khách chưa trả online' : 'Chưa thu tiền'
}

export const PAYMENT_METHOD_SHORT: Record<OrderDetail['paymentMethod'], string> = {
  COD: 'COD',
  ONLINE: 'VNPay',
}

export function canConfirmOrder(order: PaymentFields) {
  return (
    order.status === 'PENDING' && (order.paymentMethod === 'COD' || order.paymentStatus === 'PAID')
  )
}
