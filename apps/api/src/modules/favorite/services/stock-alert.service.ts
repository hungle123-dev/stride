import { config } from '../../../config.ts'
import { notFound } from '../../../shared/infra/app-error.ts'
import {
  claimStockAlert,
  findAlertSku,
  findDueStockAlerts,
  releaseStockAlert,
  saveStockAlert,
} from '../repositories/stock-alert.repository.ts'

const BATCH = 50

/** Size còn hàng thì không ghi gì: nếu ghi, gọi lặp lại sẽ tự gửi thư cho mình liên tục. */
export async function subscribeStockAlert(userId: string, skuId: string): Promise<void> {
  const sku = await findAlertSku(skuId)
  if (sku === null) throw notFound('size này')
  if (sku.stock === 0) await saveStockAlert({ userId, skuId })
}

export interface StockAlertMail {
  to: string
  fullName: string
  productName: string
  colorwayName: string
  size: string
  link: string
  alertId: string
}

export type SendStockAlert = (mail: StockAlertMail) => Promise<void>

/**
 * FR-NTF-05: quét đăng ký mà size đã có hàng, dù hàng về do nhân viên nhập, huỷ đơn hay trả
 * hàng. Nhận dòng trước rồi mới gửi; gửi lỗi thì trả dòng lại cho lần sau.
 */
export async function deliverStockAlerts(now: Date, send: SendStockAlert): Promise<number> {
  let sent = 0
  const failures: unknown[] = []
  for (const { userId, skuId, user, sku } of await findDueStockAlerts(BATCH)) {
    if (!(await claimStockAlert({ userId, skuId }, now))) continue
    const { colorway, size } = sku
    const path = `/san-pham/${colorway.product.slug}?mau=${colorway.styleCode}`
    try {
      await send({
        to: user.email,
        fullName: user.fullName,
        productName: colorway.product.name,
        colorwayName: colorway.name,
        size,
        link: new URL(path, config.WEB_ORIGIN).href,
        alertId: `${userId}.${skuId}.${now.getTime()}`,
      })
      sent++
    } catch (error) {
      await releaseStockAlert({ userId, skuId })
      failures.push(error)
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, 'stock alert email failed')
  return sent
}
