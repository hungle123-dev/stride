import { logger } from '../src/shared/infra/logger.ts'
import { prisma } from '../src/shared/infra/prisma.ts'
import { seedAccounts, seedUsers } from './seed/accounts.ts'
import { seedCatalog, type SeedScale } from './seed/catalog.ts'

// docs/04-database.md mục 7. Chạy bằng `pnpm db:seed`; SEED_SCALE=large để đo NFR-01.
const scale: SeedScale = process.env['SEED_SCALE'] === 'large' ? 'large' : 'default'

try {
  const started = Date.now()
  const rows = await seedCatalog(prisma, scale)
  const accounts = seedAccounts(process.env)
  await seedUsers(prisma, accounts)
  logger.info(
    {
      scale,
      categories: rows.categories.length,
      sports: rows.sports.length,
      products: rows.products.length,
      colorways: rows.colorways.length,
      images: rows.images.length,
      skus: rows.skus.length,
      users: accounts.length,
      ms: Date.now() - started,
    },
    'seed done',
  )
} finally {
  await prisma.$disconnect()
}
