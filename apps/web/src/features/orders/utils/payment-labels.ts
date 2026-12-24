import type { OrderDetail } from '@/features/orders/api/orders-api.ts'

type PaymentFields = Pick<OrderDetail, 'paymentMethod' | 'paymentStatus' | 'paymentDueAt'>

export const SHIPPING_LABELS: Record<OrderDetail['shippingMethod'], string> = {
  STANDARD: 'Giao tiêu chuẩn',
  EXPRESS: 'Giao nhanh',
}

export const PAYMENT_METHOD_LABELS: Record<OrderDetail['paymentMethod'], string> = {
  COD: 'Thanh toán khi nhận hàng',
  ONLINE: 'Thanh toán online qua VNPay',
}

/**
 * Trạng thái trả tiền cho khách: đơn online chưa trả thì kèm số phút còn lại tới hạn (BR-14).
 * null với đơn COD chưa giao: chưa có gì để báo.
 */
export function paymentStateLabel(order: PaymentFields, now: number): string | null {
  if (order.paymentStatus === 'PAID') return 'Đã thanh toán'
  if (order.paymentMethod === 'COD') return null
  if (order.paymentDueAt === null) return 'Chưa thanh toán'
  const minutesLeft = Math.ceil((Date.parse(order.paymentDueAt) - now) / 60_000)
  return minutesLeft > 0
    ? `Chờ thanh toán, còn ${minutesLeft} phút`
    : 'Đã quá hạn thanh toán, đơn sẽ được huỷ'
}

/** Lúc khách vừa từ VNPay quay về: còn đang hỏi lại đơn, hay đã hết 60 giây chờ. */
export type ReturnState = 'none' | 'waiting' | 'timedOut'

/** Đơn online còn chờ trả: trang quay về hỏi lại, nút thanh toán lại hiện được. */
export function awaitsOnlinePayment(order: PaymentFields): boolean {
  return order.paymentMethod === 'ONLINE' && order.paymentStatus === 'UNPAID'
}
