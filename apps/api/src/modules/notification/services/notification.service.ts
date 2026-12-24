import { config, PAYMENT_TTL_MS } from '../../../config.ts'
import { notFound } from '../../../shared/infra/app-error.ts'
import { findOrderEmailById, toOrderDetail, type StoredOrderEvent } from '../../order/index.ts'
import { sendMail, type MailMessage } from '../infra/mailer.ts'
import { renderPasswordResetEmail } from '../models/account-email.ts'
import { renderOrderEmail } from '../models/order-email.ts'

export type SendMail = (message: MailMessage) => Promise<void>

const MESSAGE_ID_DOMAIN = new URL(config.WEB_ORIGIN).hostname

/**
 * Gửi chủ đơn email cho một sự kiện (FR-NTF-02). Gửi lỗi thì ném ra để hàng đợi thử lại
 * (FR-NTF-03). Message-ID theo id sự kiện: nếu worker chết sau khi SMTP đã nhận thư mà trước
 * khi báo xong job, lần thử lại vẫn là cùng một thư, trình đọc mail nhận ra được. `send`
 * truyền vào được để test không cần SMTP.
 */
export async function sendOrderEmail(
  event: StoredOrderEvent,
  send: SendMail = sendMail,
): Promise<void> {
  const row = await findOrderEmailById(event.orderId)
  if (row === null) throw notFound('đơn hàng')
  const { user, ...order } = row
  const email = renderOrderEmail({
    event,
    order: toOrderDetail(order, PAYMENT_TTL_MS),
    customerName: user.fullName,
    orderUrl: new URL(`/tai-khoan/don-hang/${order.code}`, config.WEB_ORIGIN).href,
  })
  await send({ to: user.email, ...email, messageId: `<${event.id}@${MESSAGE_ID_DOMAIN}>` })
}

/** FR-AUTH-11. Message-ID theo id yêu cầu, như email đơn hàng theo id sự kiện. */
export async function sendPasswordResetEmail(
  {
    to,
    fullName,
    link,
    requestId,
  }: { to: string; fullName: string; link: string; requestId: string },
  send: SendMail = sendMail,
): Promise<void> {
  const email = renderPasswordResetEmail({ fullName, link })
  await send({ to, ...email, messageId: `<${requestId}@${MESSAGE_ID_DOMAIN}>` })
}
