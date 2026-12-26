import { config } from '../../src/config.ts'
import { prisma } from '../../src/shared/infra/prisma.ts'
import { createRedisConnection } from '../../src/shared/infra/redis.ts'

/** Bộ đếm giới hạn nằm trong Redis; không xoá thì lần thử của test trước dồn sang test sau. */
async function resetRateCounters(): Promise<void> {
  const redis = createRedisConnection(config.REDIS_URL, 'consumer')
  const keys = await redis.keys('rl:*')
  if (keys.length > 0) await redis.del(keys)
  await redis.quit()
}

/**
 * Xoá sạch dữ liệu mọi bảng (giữ schema) và bộ đếm giới hạn (07-test-plan mục 3).
 * Gọi trong beforeEach của mỗi file integration test có ghi dữ liệu.
 */
export async function resetDatabase(): Promise<void> {
  await resetRateCounters()
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `
  if (rows.length === 0) return
  const tables = rows.map(({ tablename }) => `"public"."${tablename}"`).join(', ')
  // Tên bảng lấy từ pg_tables, không từ đầu vào người dùng.
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`)
}
