import type { PrismaClient } from '../../src/generated/prisma/client.ts'

/**
 * Seed ghi đè mọi cột của dữ liệu mẫu, gồm giá và tồn kho. Ở production chỉ được nạp vào database
 * còn trống; muốn ghi đè thật thì đặt SEED_FORCE=1.
 */
export async function mayWriteCatalog(
  prisma: PrismaClient,
  env: Record<string, string | undefined>,
): Promise<boolean> {
  if (env['NODE_ENV'] !== 'production' || env['SEED_FORCE'] === '1') return true
  return (await prisma.product.count()) === 0
}
