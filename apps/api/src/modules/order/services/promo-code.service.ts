import { AppError } from '../../../shared/infra/app-error.ts'
import { PROMO_RATE_LIMIT } from '../../../shared/models/rate-limit.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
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

/** Gọi trước transaction: chặn một khách dò mã bằng cách thử liên tục. */
export async function guardPromoLookup(
  userId: string,
  code: string | undefined,
  now: Date,
): Promise<void> {
  if (code !== undefined) await guardAttempt(`promo:${userId}`, now, PROMO_RATE_LIMIT)
}

/** BR-24: % giảm của mã đang dùng được; mã không dùng được thì ném PROMO_CODE_INVALID. */
export async function getPromoPercent(code: string, now: Date, db?: Db): Promise<number> {
  const promo = await findPromoCode(code, db)
  const reason = promoRejection(promo, now)
  if (promo === null || reason !== null) throw promoError(reason ?? 'NOT_FOUND')
  return promo.percent
}

/**
 * Trừ một lượt trong transaction đặt hàng. Không giành được thì đọc lại mã để báo đúng lý do:
 * mã hết dùng được, hoặc còn dùng được nhưng % đã đổi. Cả hai đều làm đơn rollback.
 */
export async function claimPromoCode(
  claim: { code: string; percent: number; now: Date },
  tx: Db,
): Promise<void> {
  if (await claimPromoCodeUse(claim, tx)) return
  await getPromoPercent(claim.code, claim.now, tx)
  throw new AppError('PRICE_CHANGED', {
    detail: 'Mã giảm giá vừa thay đổi. Hãy xem lại đơn hàng.',
  })
}
