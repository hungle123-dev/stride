import { toMoney, type Money } from '../../../shared/models/money.ts'

/** Chữ hoa và số; khách gõ chữ thường thì được đổi trước khi kiểm. */
export const PROMO_CODE_PATTERN = /^[A-Z0-9]{3,20}$/

/** BR-24: không cho 100%, vì đơn online 0 ₫ không tạo được giao dịch. */
export const MIN_PROMO_PERCENT = 1
export const MAX_PROMO_PERCENT = 90

export interface PromoCodeState {
  maxUses: number
  usedCount: number
  perUserLimit: number | null
  expiresAt: Date
  isActive: boolean
}

/** Mã đã tắt cũng trả NOT_FOUND, để không dò được mã nào từng có. */
export type PromoRejection = 'NOT_FOUND' | 'EXPIRED' | 'USED_UP' | 'USER_LIMIT'

export function promoRejection(
  promo: PromoCodeState | null,
  { now, userUses }: { now: Date; userUses: number },
): PromoRejection | null {
  if (promo === null || !promo.isActive) return 'NOT_FOUND'
  if (promo.expiresAt.getTime() <= now.getTime()) return 'EXPIRED'
  if (promo.usedCount >= promo.maxUses) return 'USED_UP'
  if (promo.perUserLimit !== null && userUses >= promo.perUserLimit) return 'USER_LIMIT'
  return null
}

interface Totals {
  subtotal: Money
  shippingFee: Money
  total: Money
}

/** BR-24: giảm theo % tiền hàng, làm tròn xuống đồng; phí giao hàng giữ nguyên. */
export function discountedTotals(totals: Totals, percent: number): Totals & { discount: Money } {
  const discount = toMoney(Math.floor((totals.subtotal * percent) / 100))
  return { ...totals, discount, total: toMoney(totals.total - discount) }
}
