import type { EmailTokenPurpose } from '../../../generated/prisma/enums.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export type { EmailTokenPurpose }

export async function insertEmailToken(
  data: { userId: string; purpose: EmailTokenPurpose; expiresAt: Date },
  db: Db = prisma,
): Promise<void> {
  await db.emailToken.create({ data })
}

/** Yêu cầu còn hạn mà chưa gửi email, cũ nhất trước. */
export async function findUnsentEmailTokens(now: Date, db: Db = prisma) {
  return db.emailToken.findMany({
    where: { sentAt: null, expiresAt: { gt: now } },
    select: { id: true, purpose: true, user: { select: { email: true, fullName: true } } },
    orderBy: { createdAt: 'asc' },
    take: 20,
  })
}

/** Giành một yêu cầu để gửi, ghi bản băm của token; hai worker thì chỉ một bên được true. */
export async function claimEmailToken(
  { id, tokenHash, at }: { id: string; tokenHash: string; at: Date },
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.emailToken.updateMany({
    where: { id, sentAt: null },
    data: { tokenHash, sentAt: at },
  })
  return count === 1
}

/** Gửi lỗi: trả yêu cầu về hàng chờ cho lượt sau. */
export async function releaseEmailToken(id: string, db: Db = prisma): Promise<void> {
  await db.emailToken.update({ where: { id }, data: { tokenHash: null, sentAt: null } })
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
export async function useUserEmailTokens(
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
