import type { EmailTokenPurpose } from '../../../generated/prisma/enums.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export type { EmailTokenPurpose }

export async function insertEmailToken(
  data: { userId: string; purpose: EmailTokenPurpose; expiresAt: Date },
  db: Db = prisma,
): Promise<string> {
  const { id } = await db.emailToken.create({ data, select: { id: true } })
  return id
}

/** Yêu cầu còn gửi được: chưa dùng và chưa hết hạn. */
export async function findPendingEmailToken(id: string, now: Date, db: Db = prisma) {
  return db.emailToken.findFirst({
    where: { id, usedAt: null, expiresAt: { gt: now } },
    select: { purpose: true, user: { select: { email: true, fullName: true } } },
  })
}

/** Ghi bản băm của token sắp gửi; gửi lại thì token mới thay token cũ. */
export async function updateEmailTokenHash(
  { id, tokenHash, sentAt }: { id: string; tokenHash: string; sentAt: Date },
  db: Db = prisma,
): Promise<void> {
  await db.emailToken.update({ where: { id }, data: { tokenHash, sentAt } })
}

/** Người chủ của token còn dùng được cho đúng việc này, hoặc null. */
export async function findUsableTokenUserId(
  { tokenHash, purpose }: { tokenHash: string; purpose: EmailTokenPurpose },
  now: Date,
  db: Db = prisma,
): Promise<string | null> {
  const row = await db.emailToken.findFirst({
    where: { tokenHash, purpose, usedAt: null, expiresAt: { gt: now } },
    select: { userId: true },
  })
  return row?.userId ?? null
}

/** Token đã dùng của một người đã xác minh email: mở lại link thì không phải lỗi. */
export async function findVerifiedByUsedToken(
  tokenHash: string,
  db: Db = prisma,
): Promise<boolean> {
  const row = await db.emailToken.findFirst({
    where: {
      tokenHash,
      purpose: 'VERIFY_EMAIL',
      usedAt: { not: null },
      user: { emailVerifiedAt: { not: null } },
    },
    select: { id: true },
  })
  return row !== null
}

/** Việc đã xong thì mọi link cùng loại đã gửi cho người này hết tác dụng. */
export async function consumeUserEmailTokens(
  { userId, purpose }: { userId: string; purpose: EmailTokenPurpose },
  now: Date,
  db: Db = prisma,
): Promise<void> {
  await db.emailToken.updateMany({
    where: { userId, purpose, usedAt: null },
    data: { usedAt: now },
  })
}

export async function deleteEmailTokensExpiredBefore(
  before: Date,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.emailToken.deleteMany({ where: { expiresAt: { lt: before } } })
  return count
}
