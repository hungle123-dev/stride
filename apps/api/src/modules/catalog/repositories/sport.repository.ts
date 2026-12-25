import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface SportRow {
  id: string
  name: string
  slug: string
}

export type CatalogSport = SportRow & { isActive: boolean }

/** Mọi môn, xếp theo `position` rồi theo tên. */
export async function findAllSports(db: Db = prisma): Promise<CatalogSport[]> {
  return db.sport.findMany({
    select: { id: true, name: true, slug: true, isActive: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
  })
}

/** Chỉ trả những slug có thật; service so số dòng để biết có slug sai. */
export async function findSportIdsBySlugs(slugs: string[], db: Db = prisma): Promise<string[]> {
  const rows = await db.sport.findMany({ where: { slug: { in: slugs } }, select: { id: true } })
  return rows.map((row) => row.id)
}
