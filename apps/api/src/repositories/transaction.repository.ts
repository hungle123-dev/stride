import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../utils/prisma.ts'

/** Client trong một transaction; repository nhận nó qua tham số `db`, mặc định là `prisma`. */
export type Db = Prisma.TransactionClient

/**
 * Service quyết định ranh giới transaction (03-architecture mục 3) nhưng không chạm Prisma:
 * nó gọi hàm này rồi truyền `tx` vào các repository. `work` ném lỗi thì mọi thay đổi rollback.
 */
export function runInTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
  return prisma.$transaction(work, TRANSACTION_LIMITS)
}

/**
 * Mặc định của Prisma là chờ kết nối 2 giây, chạy tối đa 5 giây. Lúc nhiều khách cùng đặt
 * hàng (NFR-02), request phải xếp hàng chờ kết nối trong pool rồi chờ khoá dòng SKU, nên nới
 * thời gian chờ ra để giờ cao điểm không thành lỗi 500. Thời gian chạy vẫn có giới hạn, để một
 * transaction treo không giữ khoá mãi.
 */
const TRANSACTION_LIMITS = { maxWait: 10_000, timeout: 15_000 } as const
