import { config } from '../config.ts'
import { toMoney } from '../models/money.ts'
import type { OrderDetail } from '../models/order-detail.ts'
import { vnpayPaymentUrl, type VnpayMerchant } from '../models/vnpay.ts'
import { findPendingPayment } from '../repositories/payment.repository.ts'
import type { Db } from '../repositories/transaction.repository.ts'
import { getOrderDetail, PAYMENT_TTL_MS } from './order.service.ts'

export const VNPAY_MERCHANT: VnpayMerchant = {
  paymentUrl: config.VNPAY_PAYMENT_URL,
  tmnCode: config.VNPAY_TMN_CODE,
  hashSecret: config.VNPAY_HASH_SECRET,
}

export interface OrderWithPaymentUrl {
  order: OrderDetail
  /** Trang thanh toán VNPay cho đơn ONLINE còn giao dịch đang chờ; đơn COD thì null (FR-PAY-01). */
  paymentUrl: string | null
}

/** Chi tiết đơn kèm URL VNPay của giao dịch đang chờ; đơn COD hay không còn giao dịch chờ thì null. */
export async function withPaymentUrl(
  orderId: string,
  clientIp: string | null,
  tx: Db,
): Promise<OrderWithPaymentUrl> {
  const order = await getOrderDetail(orderId, tx)
  const payment = order.paymentMethod === 'ONLINE' ? await findPendingPayment(orderId, tx) : null
  if (payment === null) return { order, paymentUrl: null }
  const request = {
    paymentId: payment.id,
    orderCode: order.code,
    amount: toMoney(payment.amount),
    createdAt: payment.createdAt,
    // BR-14: hạn tính từ lúc đặt, không từ lúc mở giao dịch
    expiresAt: new Date(order.createdAt.getTime() + PAYMENT_TTL_MS),
    returnUrl: new URL(`/tai-khoan/don-hang/${order.code}`, config.WEB_ORIGIN).href,
    clientIp,
  }
  return { order, paymentUrl: vnpayPaymentUrl(request, VNPAY_MERCHANT) }
}
