import { prisma } from '../infra/prisma.ts'
import type { Db } from './transaction.repository.ts'

/**
 * Khoá dòng user tới hết transaction, để các thao tác trên dữ liệu của cùng một người (như sổ
 * địa chỉ) chạy lần lượt: hai request thêm địa chỉ cùng lúc không cùng đếm được 9.
 */
export async function lockUser(userId: string, db: Db = prisma): Promise<void> {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`
}
