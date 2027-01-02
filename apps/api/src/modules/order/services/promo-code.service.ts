import { AppError } from '../../../shared/infra/app-error.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { guardAttempt, releaseAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { promoRejection, type PromoRejection } from '../models/promo-code.ts'
import {
  claimPromoCodeUse,
  countUserPromoOrders,
  findPromoCode,
} from '../repositories/promo-code.repository.ts'

const REJECTION_DETAILS: Record<PromoRejection, string> = {
  NOT_FOUND: 'Mã giảm giá không tồn tại.',
  EXPIRED: 'Mã giảm giá đã hết hạn.',
  USED_UP: 'Mã giảm giá đã hết lượt dùng.',
  USER_LIMIT: 'Bạn đã dùng hết lượt của mã này.',
}

function promoError(reason: PromoRejection): AppError {
  return new AppError('PROMO_CODE_INVALID', {
    detail: REJECTION_DETAILS[reason],
    errors: [{ path: 'promoCode', reason }],
  })
}

/**
 * Chạy `work` có tra mã giảm giá: chặn một khách dò mã bằng cách thử liên tục. Đếm trước khi tra,
 * rồi trả lại lượt trừ khi chính mã bị từ chối; hết hàng hay đổi giá không phải là dò mã. Gọi
 * ngoài transaction.
 */
export async function withPromoLookup<T>(
  { userId, code, now }: { userId: string; code: string | undefined; now: Date },
  work: () => Promise<T>,
): Promise<T> {
  if (code === undefined) return work()
  await guardAttempt('promoLookup', userId, now)
  try {
    const result = await work()
    await releaseAttempt('promoLookup', userId)
    return result
  } catch (error) {
    const guessed = error instanceof AppError && error.code === 'PROMO_CODE_INVALID'
    if (!guessed) await releaseAttempt('promoLookup', userId)
    throw error
  }
}

interface PromoUse {
  code: string
  userId: string
  now: Date
}

/** BR-24: % giảm của mã khách đang dùng được; mã không dùng được thì ném PROMO_CODE_INVALID. */
export async function getPromoPercent({ code, userId, now }: PromoUse, db?: Db): Promise<number> {
  const promo = await findPromoCode(code, db)
  // Lúc đặt đơn khách đang giữ khoá user, nên hai đơn không cùng đếm ra một số
  const userUses =
    promo === null || promo.perUserLimit === null ? 0 : await countUserPromoOrders(userId, code, db)
  const reason = promoRejection(promo, { now, userUses })
  if (promo === null || reason !== null) throw promoError(reason ?? 'NOT_FOUND')
  return promo.percent
}

/**
 * Trừ một lượt trong transaction đặt hàng. Không giành được thì đọc lại mã để báo đúng lý do:
 * mã hết dùng được, hoặc còn dùng được nhưng % đã đổi. Cả hai đều làm đơn rollback.
 */
export async function claimPromoCode(claim: PromoUse & { percent: number }, tx: Db): Promise<void> {
  if (await claimPromoCodeUse(claim, tx)) return
  await getPromoPercent(claim, tx)
  throw new AppError('PRICE_CHANGED', {
    detail: 'Mã giảm giá vừa thay đổi. Hãy xem lại đơn hàng.',
  })
}
