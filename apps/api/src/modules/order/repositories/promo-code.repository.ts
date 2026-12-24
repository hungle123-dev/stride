import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface PromoCodeRow {
  percent: number
  maxUses: number
  usedCount: number
  expiresAt: Date
  isActive: boolean
}

export async function findPromoCode(code: string, db: Db = prisma): Promise<PromoCodeRow | null> {
  return db.promoCode.findUnique({
    where: { code },
    select: { percent: true, maxUses: true, usedCount: true, expiresAt: true, isActive: true },
  })
}

/**
 * Lấy một lượt nếu mã còn lượt. Một câu `UPDATE … WHERE used_count < max_uses`, nên hai đơn
 * cùng giành lượt cuối thì đơn sau chờ khoá dòng rồi thấy đã hết. false: hết lượt.
 */
export async function claimPromoCodeUse(code: string, db: Db = prisma): Promise<boolean> {
  const count = await db.$executeRaw`
    UPDATE promo_codes SET used_count = used_count + 1, updated_at = now()
    WHERE code = ${code} AND used_count < max_uses`
  return count === 1
}

export async function releasePromoCodeUse(code: string, db: Db = prisma): Promise<void> {
  await db.$executeRaw`
    UPDATE promo_codes SET used_count = used_count - 1, updated_at = now()
    WHERE code = ${code} AND used_count > 0`
}
