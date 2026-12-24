import { config, PAYMENT_TTL_MS, VNPAY_MERCHANT } from '../../../config.ts'
import { toMoney } from '../../../shared/models/money.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { vnpayPaymentUrl } from '../../payment/index.ts'
import type { OrderDetail } from '../models/order-detail.ts'
import { findPendingPayment } from '../repositories/payment.repository.ts'
import { getOrderDetail } from './order.service.ts'

export interface OrderWithPaymentUrl {
  order: OrderDetail
  /** Trang thanh toán VNPay cho đơn ONLINE còn giao dịch đang chờ; đơn COD thì null (FR-PAY-01). */
  paymentUrl: string | null
}

/** Chi tiết đơn kèm URL VNPay của giao dịch đang chờ; COD, hết giao dịch chờ hay quá hạn thì null. */
export async function withPaymentUrl(
  orderId: string,
  { clientIp, now }: { clientIp: string | null; now: Date },
  tx: Db,
): Promise<OrderWithPaymentUrl> {
  const order = await getOrderDetail(orderId, tx)
  const payment = order.paymentMethod === 'ONLINE' ? await findPendingPayment(orderId, tx) : null
  // BR-14: hạn tính từ lúc đặt, không từ lúc mở giao dịch
  const expiresAt = new Date(order.createdAt.getTime() + PAYMENT_TTL_MS)
  if (payment === null || now >= expiresAt) return { order, paymentUrl: null }
  const request = {
    paymentId: payment.id,
    orderCode: order.code,
    amount: toMoney(payment.amount),
    createdAt: payment.createdAt,
    expiresAt,
    returnUrl: new URL(`/tai-khoan/don-hang/${order.code}`, config.WEB_ORIGIN).href,
    clientIp,
  }
  return { order, paymentUrl: vnpayPaymentUrl(request, VNPAY_MERCHANT) }
}
