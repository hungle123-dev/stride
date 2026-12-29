import { config, PAYMENT_TTL_MS } from '../../../config.ts'
import { notFound } from '../../../shared/infra/app-error.ts'
import { findMailRecipient, prepareEmailLink } from '../../account/index.ts'
import { getStockAlertMail } from '../../favorite/index.ts'
import { findOrderEmailById, toOrderDetail, type StoredOrderEvent } from '../../order/index.ts'
import { sendMail, type MailMessage } from '../infra/mailer.ts'
import { accountEmail, passwordChangedEmail } from '../models/account-email.ts'
import type { NotificationEvent } from '../models/notification-event.ts'
import { orderEmail } from '../models/order-email.ts'
import { stockEmail } from '../models/stock-email.ts'
import { renderEmail } from '../templates/render.ts'

export type SendMail = (message: MailMessage) => Promise<void>

const MESSAGE_ID_DOMAIN = new URL(config.WEB_ORIGIN).hostname

/**
 * Gửi email của một sự kiện. Gửi lỗi thì ném ra để hàng đợi thử lại (FR-NTF-03). Message-ID theo
 * id sự kiện: nếu worker chết sau khi SMTP đã nhận thư mà trước khi báo xong job, lần thử lại vẫn
 * là cùng một thư, trình đọc mail nhận ra được. `send` truyền vào được để test không cần SMTP.
 */
export async function sendEventEmail(
  event: NotificationEvent,
  send: SendMail = sendMail,
): Promise<void> {
  const email = await emailFor(event)
  if (email === null) return
  await send({ ...email, messageId: `<${event.id}@${MESSAGE_ID_DOMAIN}>` })
}

/** null khi việc không còn cần báo: link đã dùng hay hết hạn, sản phẩm đã thôi bán. */
async function emailFor(event: NotificationEvent): Promise<Omit<MailMessage, 'messageId'> | null> {
  switch (event.type) {
    case 'EMAIL_LINK_REQUESTED': {
      const link = await prepareEmailLink(event.payload.tokenId, new Date())
      return link && { to: link.to, ...renderEmail(accountEmail(link)) }
    }
    case 'PASSWORD_CHANGED': {
      const user = await findMailRecipient(event.payload.userId)
      if (user === null) return null
      const resetUrl = new URL('/quen-mat-khau', config.WEB_ORIGIN).href
      return { to: user.to, ...renderEmail(passwordChangedEmail(user.fullName, resetUrl)) }
    }
    case 'STOCK_ALERT_DUE': {
      const alert = await getStockAlertMail(event.payload)
      return alert && { to: alert.to, ...renderEmail(stockEmail(alert)) }
    }
    default:
      return orderMessage(event)
  }
}

/** FR-NTF-02: thư cho chủ đơn. */
async function orderMessage(event: StoredOrderEvent): Promise<Omit<MailMessage, 'messageId'>> {
  const row = await findOrderEmailById(event.orderId)
  if (row === null) throw notFound('đơn hàng')
  const { user, ...order } = row
  const email = renderEmail(
    orderEmail({
      event,
      order: toOrderDetail(order, PAYMENT_TTL_MS),
      customerName: user.fullName,
      orderUrl: new URL(`/tai-khoan/don-hang/${order.code}`, config.WEB_ORIGIN).href,
    }),
  )
  return { to: user.email, ...email }
}
