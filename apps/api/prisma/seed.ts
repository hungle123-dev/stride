import { logger } from '../src/shared/infra/logger.ts'
import { prisma } from '../src/shared/infra/prisma.ts'
import { closeSharedLimiters } from '../src/shared/infra/shared-limiter.ts'
import { seedAccounts, seedUsers } from './seed/accounts.ts'
import { seedCatalog, type SeedScale } from './seed/catalog.ts'
import { mayWriteCatalog } from './seed/guard.ts'

// docs/04-database.md mục 7. Chạy bằng `pnpm db:seed`; SEED_SCALE=large để đo NFR-01.
const scale: SeedScale = process.env['SEED_SCALE'] === 'large' ? 'large' : 'default'

try {
  const started = Date.now()
  const rows = (await mayWriteCatalog(prisma, process.env))
    ? await seedCatalog(prisma, scale)
    : undefined
  if (rows === undefined) logger.warn('database đã có sản phẩm: không ghi đè danh mục')
  const accounts = seedAccounts(process.env)
  await seedUsers(prisma, accounts)
  logger.info(
    {
      scale,
      products: rows?.products.length ?? 0,
      skus: rows?.skus.length ?? 0,
      users: accounts.length,
      ms: Date.now() - started,
    },
    'seed done',
  )
} finally {
  await prisma.$disconnect()
  // Băm mật khẩu có mở kết nối Redis; không đóng thì seed không thoát
  closeSharedLimiters()
}
