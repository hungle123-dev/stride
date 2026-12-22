import { logger } from '../src/utils/logger.ts'
import { prisma } from '../src/utils/prisma.ts'
import { seedCatalog, type SeedScale } from './seed/catalog.ts'

// docs/04-database.md mục 7. Chạy bằng `pnpm db:seed`; SEED_SCALE=large để đo NFR-01.
// Tài khoản admin@stride.local, customer@stride.local được thêm ở M2, khi có bảng users.
const scale: SeedScale = process.env['SEED_SCALE'] === 'large' ? 'large' : 'default'

try {
  const started = Date.now()
  const rows = await seedCatalog(prisma, scale)
  logger.info(
    {
      scale,
      categories: rows.categories.length,
      sports: rows.sports.length,
      products: rows.products.length,
      colorways: rows.colorways.length,
      images: rows.images.length,
      skus: rows.skus.length,
      ms: Date.now() - started,
    },
    'seed done',
  )
} finally {
  await prisma.$disconnect()
}
