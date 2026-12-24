import { AppError } from '../../../shared/infra/app-error.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { promoRejection, type PromoRejection } from '../models/promo-code.ts'
import { claimPromoCodeUse, findPromoCode } from '../repositories/promo-code.repository.ts'

const REJECTION_DETAILS: Record<PromoRejection, string> = {
  NOT_FOUND: 'Mã giảm giá không tồn tại.',
  EXPIRED: 'Mã giảm giá đã hết hạn.',
  USED_UP: 'Mã giảm giá đã hết lượt dùng.',
}

function promoError(reason: PromoRejection): AppError {
  return new AppError('PROMO_CODE_INVALID', {
    detail: REJECTION_DETAILS[reason],
    errors: [{ path: 'promoCode', reason }],
  })
}

/** BR-24: % giảm của mã đang dùng được; mã không dùng được thì ném PROMO_CODE_INVALID. */
export async function getPromoPercent(code: string, now: Date, db?: Db): Promise<number> {
  const promo = await findPromoCode(code, db)
  const reason = promoRejection(promo, now)
  if (promo === null || reason !== null) throw promoError(reason ?? 'NOT_FOUND')
  return promo.percent
}

/** Trừ một lượt trong transaction đặt hàng; đơn khác vừa lấy lượt cuối thì cả đơn rollback. */
export async function claimPromoCode(code: string, tx: Db): Promise<void> {
  if (!(await claimPromoCodeUse(code, tx))) throw promoError('USED_UP')
}
