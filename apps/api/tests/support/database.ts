import { prisma } from '../../src/shared/infra/prisma.ts'

/**
 * Xoá sạch dữ liệu mọi bảng, giữ schema (07-test-plan mục 3).
 * Gọi trong beforeEach của mỗi file integration test có ghi dữ liệu.
 */
export async function resetDatabase(): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `
  if (rows.length === 0) return
  const tables = rows.map(({ tablename }) => `"public"."${tablename}"`).join(', ')
  // Tên bảng lấy từ pg_tables, không từ đầu vào người dùng.
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`)
}
