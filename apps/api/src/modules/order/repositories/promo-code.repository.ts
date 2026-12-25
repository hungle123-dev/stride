import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import {
  definedOnly,
  rethrowUniqueViolation,
  type Changes,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'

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

const ADMIN_SELECT = {
  id: true,
  code: true,
  percent: true,
  maxUses: true,
  usedCount: true,
  expiresAt: true,
  isActive: true,
  createdAt: true,
} as const

export interface AdminPromoCodeRow extends PromoCodeRow {
  id: string
  code: string
  createdAt: Date
}

export interface NewPromoCode {
  code: string
  percent: number
  maxUses: number
  expiresAt: Date
  isActive: boolean
}

export type PromoCodeChanges = Changes<Omit<NewPromoCode, 'code'>>

export async function countPromoCodes(db: Db = prisma): Promise<number> {
  return db.promoCode.count()
}

export async function findPromoCodes(
  page: PageWindow,
  db: Db = prisma,
): Promise<AdminPromoCodeRow[]> {
  return db.promoCode.findMany({
    select: ADMIN_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...page,
  })
}

/** Mã đã có thì ném `UniqueViolationError('code')`. */
export async function insertPromoCode(
  data: NewPromoCode,
  db: Db = prisma,
): Promise<AdminPromoCodeRow> {
  return rethrowUniqueViolation(() => db.promoCode.create({ data, select: ADMIN_SELECT }), {
    promo_codes_code_key: 'code',
  })
}

/** Khoá mã rồi đọc, để "trước khi sửa" ghi trong nhật ký đúng là giá trị bị ghi đè. */
export async function lockPromoCodeById(id: string, db: Db): Promise<AdminPromoCodeRow | null> {
  await db.$queryRaw`SELECT id FROM promo_codes WHERE id = ${id}::uuid FOR UPDATE`
  return db.promoCode.findUnique({ where: { id }, select: ADMIN_SELECT })
}

/** null nếu không có mã mang id này. */
export async function updatePromoCodeById(
  id: string,
  changes: PromoCodeChanges,
  db: Db = prisma,
): Promise<AdminPromoCodeRow | null> {
  const [row] = await db.promoCode.updateManyAndReturn({
    where: { id },
    data: definedOnly(changes),
    select: ADMIN_SELECT,
  })
  return row ?? null
}
