import type { CategoryRow } from '../models/category-tree.ts'
import { prisma } from '../utils/prisma.ts'

/** Mọi danh mục, dạng phẳng. Bảng chỉ vài chục dòng nên đọc hết một lần. */
export async function findAllCategories(): Promise<CategoryRow[]> {
  return prisma.category.findMany({
    select: { id: true, parentId: true, name: true, slug: true, position: true },
  })
}

export async function findCategoryIdBySlug(slug: string): Promise<string | null> {
  const row = await prisma.category.findUnique({ where: { slug }, select: { id: true } })
  return row?.id ?? null
}
