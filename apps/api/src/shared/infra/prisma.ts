import { config } from '../../config.ts'
import { PrismaClient } from '../../generated/prisma/client.ts'
import { TransactionPg } from './transaction-pg.ts'

// Một PrismaClient cho cả tiến trình: mỗi client giữ một pool kết nối riêng.
export const prisma = new PrismaClient({
  adapter: new TransactionPg({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_SIZE,
  }),
})
