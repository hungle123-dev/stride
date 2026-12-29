import { config } from '../../../config.ts'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import type { MailEvent } from '../../../shared/models/mail-event.ts'
import { DAY_MS } from '../../../shared/models/vietnam-day.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import {
  claimStockAlert,
  countPendingStockAlerts,
  deleteStockAlertsSentBefore,
  findAlertSkuById,
  findDueStockAlerts,
  findStockAlertMail,
  upsertStockAlert,
} from '../repositories/stock-alert.repository.ts'

const BATCH = 50
const MAX_PENDING = 100
/** Đã gửi thì giữ 30 ngày để tra khi khách hỏi, rồi xoá. */
const KEEP_SENT_MS = 30 * DAY_MS

/** Size còn hàng thì từ chối: nếu ghi, gọi lặp lại sẽ tự gửi thư cho mình liên tục. */
export async function subscribeStockAlert(userId: string, skuId: string): Promise<void> {
  const sku = await findAlertSkuById(skuId)
  if (sku === null) throw notFound('size này')
  if (sku.stock !== 0) {
    throw new AppError('SIZE_IN_STOCK', {
      detail: 'Size này vừa có hàng lại, bạn mua được ngay.',
    })
  }
  await withUserLock(userId, async (tx) => {
    if ((await countPendingStockAlerts({ userId, skuId }, tx)) >= MAX_PENDING) {
      throw new AppError('STOCK_ALERTS_FULL', {
        detail: `Bạn đang chờ báo hàng cho ${MAX_PENDING} size. Hãy đợi có hàng rồi đăng ký thêm.`,
      })
    }
    await upsertStockAlert({ userId, skuId }, tx)
  })
}

export function purgeStockAlerts(now: Date): Promise<number> {
  return deleteStockAlertsSentBefore(new Date(now.getTime() - KEEP_SENT_MS))
}

/**
 * FR-NTF-05: quét đăng ký mà size đã có hàng, dù hàng về do nhân viên nhập, huỷ đơn hay trả
 * hàng. Đánh dấu và ghi sự kiện cùng transaction; việc gửi và thử lại là của hàng đợi.
 */
export async function queueStockAlerts(now: Date): Promise<number> {
  let queued = 0
  for (;;) {
    const due = await findDueStockAlerts(BATCH, now)
    for (const alert of due) {
      if (await queueStockAlert(alert, now)) queued++
    }
    if (due.length < BATCH) return queued
  }
}

function queueStockAlert(alert: { userId: string; skuId: string }, now: Date): Promise<boolean> {
  return runInTransaction(async (tx) => {
    if (!(await claimStockAlert(alert, now, tx))) return false
    const event: MailEvent = { type: 'STOCK_ALERT_DUE', payload: alert }
    await insertOutboxEvent(event, tx)
    return true
  })
}

export interface StockAlertMail {
  to: string
  fullName: string
  productName: string
  colorwayName: string
  size: string
  link: string
}

/** Nội dung thư của một đăng ký; null khi sản phẩm đã thôi bán. */
export async function getStockAlertMail(alert: {
  userId: string
  skuId: string
}): Promise<StockAlertMail | null> {
  const row = await findStockAlertMail(alert)
  if (row === null) return null
  const { user, sku } = row
  const { colorway, size } = sku
  const path = `/san-pham/${colorway.product.slug}?mau=${colorway.styleCode}`
  return {
    to: user.email,
    fullName: user.fullName,
    productName: colorway.product.name,
    colorwayName: colorway.name,
    size,
    link: new URL(path, config.WEB_ORIGIN).href,
  }
}
