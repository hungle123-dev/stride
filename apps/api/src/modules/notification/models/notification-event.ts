import type { MailEvent } from '../../../shared/models/mail-event.ts'
import type { StoredOrderEvent } from '../../order/index.ts'

/** Một job của hàng đợi `notifications`: một sự kiện outbox, gửi nhiều nhất một email. */
export type NotificationEvent = StoredOrderEvent | (MailEvent & { id: string; orderId: null })
