import { config } from '../../config.ts'
import { PrismaClient } from '../../generated/prisma/client.ts'
import { TransactionPg } from './transaction-pg.ts'

// Một PrismaClient cho cả tiến trình: mỗi client giữ một pool kết nối riêng.
export const prisma = new PrismaClient({
  adapter: new TransactionPg({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_SIZE,
    // Không có hạn thì một câu treo giữ kết nối mãi, pool cạn là cả API đứng. Hết hạn chờ kết nối
    // hay chờ khoá thì API trả 503; câu lệnh và transaction bỏ dở bị database cắt
    connectionTimeoutMillis: 10_000,
    lock_timeout: 10_000,
    statement_timeout: 15_000,
    idle_in_transaction_session_timeout: 30_000,
  }),
})
