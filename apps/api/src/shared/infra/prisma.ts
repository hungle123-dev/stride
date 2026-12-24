import { PrismaPg } from '@prisma/adapter-pg'
import { config } from '../../config.ts'
import { PrismaClient } from '../../generated/prisma/client.ts'

// Một PrismaClient cho cả tiến trình: mỗi client giữ một pool kết nối riêng.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.DATABASE_URL, max: config.DATABASE_POOL_SIZE }),
})
