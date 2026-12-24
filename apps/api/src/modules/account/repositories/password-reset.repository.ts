import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export async function insertPasswordReset(
  data: { userId: string; expiresAt: Date },
  db: Db = prisma,
): Promise<void> {
  await db.passwordReset.create({ data })
}

/** Yêu cầu còn hạn mà chưa gửi email, cũ nhất trước. */
export async function findUnsentPasswordResets(now: Date, db: Db = prisma) {
  return db.passwordReset.findMany({
    where: { sentAt: null, expiresAt: { gt: now } },
    select: { id: true, user: { select: { email: true, fullName: true } } },
    orderBy: { createdAt: 'asc' },
    take: 20,
  })
}

/** Giành một yêu cầu để gửi, ghi bản băm của token; hai worker thì chỉ một bên được true. */
export async function claimPasswordReset(
  { id, tokenHash, at }: { id: string; tokenHash: string; at: Date },
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.passwordReset.updateMany({
    where: { id, sentAt: null },
    data: { tokenHash, sentAt: at },
  })
  return count === 1
}

/** Gửi lỗi: trả yêu cầu về hàng chờ cho lượt sau. */
export async function releasePasswordReset(id: string, db: Db = prisma): Promise<void> {
  await db.passwordReset.update({ where: { id }, data: { tokenHash: null, sentAt: null } })
}

/** Người chủ của token còn dùng được, hoặc null. */
export async function findUsableResetUserId(
  tokenHash: string,
  now: Date,
  db: Db = prisma,
): Promise<string | null> {
  const row = await db.passwordReset.findFirst({
    where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
    select: { userId: true },
  })
  return row?.userId ?? null
}

/** Đổi được mật khẩu rồi thì mọi link đã gửi cho người này hết tác dụng. */
export async function useUserPasswordResets(
  userId: string,
  now: Date,
  db: Db = prisma,
): Promise<void> {
  await db.passwordReset.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } })
}

export async function deletePasswordResetsExpiredBefore(
  before: Date,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.passwordReset.deleteMany({ where: { expiresAt: { lt: before } } })
  return count
}
