import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { USER_SELECT, type UserRow } from './user.repository.ts'

export interface NewRefreshToken {
  userId: string
  tokenHash: string
  familyId: string
  familyCreatedAt: Date
  expiresAt: Date
  userAgent: string | null
  ip: string | null
}

export interface StoredRefreshToken {
  id: string
  familyId: string
  expiresAt: Date
  revokedAt: Date | null
  familyCreatedAt: Date
  user: UserRow
}

export async function insertRefreshToken(
  data: NewRefreshToken,
  db: Db = prisma,
): Promise<{ id: string }> {
  return db.refreshToken.create({ data, select: { id: true } })
}

/** Tìm theo chuỗi băm, kể cả token đã thu hồi hay hết hạn: service cần biết để phát hiện dùng lại. */
export async function findRefreshToken(
  tokenHash: string,
  db: Db = prisma,
): Promise<StoredRefreshToken | null> {
  return db.refreshToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      familyId: true,
      expiresAt: true,
      revokedAt: true,
      familyCreatedAt: true,
      user: { select: USER_SELECT },
    },
  })
}

/**
 * Thu hồi nếu token còn hiệu lực; true nếu chính lần gọi này thu hồi được. Điều kiện
 * `revoked_at IS NULL` nằm trong câu UPDATE nên hai request đồng thời chỉ một bên thắng.
 */
export async function revokeIfActive(
  where: { id: string } | { tokenHash: string },
  now: Date,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.refreshToken.updateMany({
    where: { ...where, revokedAt: null },
    data: { revokedAt: now },
  })
  return count === 1
}

export async function updateReplacedBy(
  id: string,
  replacedById: string,
  db: Db = prisma,
): Promise<void> {
  await db.refreshToken.update({ where: { id }, data: { replacedById } })
}

/**
 * Token hết hạn không dùng được nữa (cookie cũng đã hết hạn) nên xoá được. Token đã thu hồi mà
 * còn hạn thì giữ: cần nó để phát hiện dùng lại.
 */
export async function deleteRefreshTokensExpiredBefore(
  before: Date,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.refreshToken.deleteMany({ where: { expiresAt: { lt: before } } })
  return count
}

/** Thu hồi mọi token còn hiệu lực của một family (ADR-0007). */
export async function revokeFamily(familyId: string, now: Date, db: Db = prisma): Promise<number> {
  const { count } = await db.refreshToken.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: now },
  })
  return count
}

/**
 * Thu hồi token còn hiệu lực của một người; `familyId` để chỉ một phiên, hay mọi phiên trừ một.
 * Luôn lọc theo `userId`, nên id phiên của người khác không làm gì.
 */
export async function revokeUserTokens(
  { userId, familyId }: { userId: string; familyId?: string | { not: string } },
  now: Date,
  db: Db = prisma,
): Promise<void> {
  await db.refreshToken.updateMany({
    where: { userId, revokedAt: null, ...(familyId !== undefined && { familyId }) },
    data: { revokedAt: now },
  })
}

export interface ActiveSession {
  familyId: string
  userAgent: string | null
  ip: string | null
  createdAt: Date
}

/** Mỗi phiên còn sống có đúng một token chưa thu hồi: token mới nhất của family. */
export async function findActiveSessions(
  userId: string,
  now: Date,
  db: Db = prisma,
): Promise<ActiveSession[]> {
  return db.refreshToken.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: now } },
    select: { familyId: true, userAgent: true, ip: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}
