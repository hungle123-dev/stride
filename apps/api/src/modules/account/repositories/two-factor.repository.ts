import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface TwoFactorRow {
  email: string
  passwordHash: string
  totpSecret: string | null
  totpEnabledAt: Date | null
}

export async function findTwoFactor(userId: string, db: Db = prisma): Promise<TwoFactorRow | null> {
  const select = { email: true, passwordHash: true, totpSecret: true, totpEnabledAt: true }
  return db.user.findUnique({ where: { id: userId }, select })
}

export async function updateTotp(
  userId: string,
  data: { totpSecret?: string | null; totpEnabledAt?: Date | null; totpLastStep?: number | null },
  db: Db = prisma,
): Promise<void> {
  await db.user.update({ where: { id: userId }, data, select: { id: true } })
}

/** Ghi nhận bước vừa dùng. false: bước này hoặc bước sau đã dùng, tức mã bị gửi lại. */
export async function consumeTotpStep(
  userId: string,
  step: number,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.user.updateMany({
    where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  })
  return count === 1
}

export async function insertRecoveryCodes(
  userId: string,
  codeHashes: string[],
  db: Db = prisma,
): Promise<void> {
  await db.recoveryCode.createMany({ data: codeHashes.map((codeHash) => ({ userId, codeHash })) })
}

export async function consumeRecoveryCode(
  userId: string,
  codeHash: string,
  now: Date,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.recoveryCode.updateMany({
    where: { userId, codeHash, usedAt: null },
    data: { usedAt: now },
  })
  return count === 1
}

export async function countRecoveryCodes(userId: string, db: Db = prisma): Promise<number> {
  return db.recoveryCode.count({ where: { userId, usedAt: null } })
}

export async function deleteRecoveryCodes(userId: string, db: Db = prisma): Promise<void> {
  await db.recoveryCode.deleteMany({ where: { userId } })
}
