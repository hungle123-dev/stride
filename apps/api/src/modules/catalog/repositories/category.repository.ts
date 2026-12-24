import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { CategoryRow } from '../models/category-tree.ts'

/** Mọi danh mục, dạng phẳng. Bảng chỉ vài chục dòng nên đọc hết một lần. */
export async function findAllCategories(db: Db = prisma): Promise<CategoryRow[]> {
  return db.category.findMany({
    select: { id: true, parentId: true, name: true, slug: true, position: true },
  })
}

export async function findCategoryIdBySlug(slug: string, db: Db = prisma): Promise<string | null> {
  const row = await db.category.findUnique({ where: { slug }, select: { id: true } })
  return row?.id ?? null
}
