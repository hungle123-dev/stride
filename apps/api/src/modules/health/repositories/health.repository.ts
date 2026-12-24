import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

/** Gửi `SELECT 1`; ném lỗi nếu database không trả lời. */
export async function pingDatabase(db: Db = prisma): Promise<void> {
  await db.$queryRaw`SELECT 1`
}
