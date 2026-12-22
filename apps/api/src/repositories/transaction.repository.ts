import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../utils/prisma.ts'

/** Client trong một transaction; repository nhận nó qua tham số `db`, mặc định là `prisma`. */
export type Db = Prisma.TransactionClient

/**
 * Service quyết định ranh giới transaction (03-architecture mục 3) nhưng không chạm Prisma:
 * nó gọi hàm này rồi truyền `tx` vào các repository. `work` ném lỗi thì mọi thay đổi rollback.
 */
export function runInTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
  return prisma.$transaction(work)
}
