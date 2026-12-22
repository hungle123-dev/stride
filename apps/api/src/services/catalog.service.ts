import { buildCategoryTree, type CategoryNode } from '../models/category-tree.ts'
import { prisma } from '../utils/prisma.ts'

export interface SportItem {
  id: string
  name: string
  slug: string
}

/** Cây danh mục cho menu (FR-CAT-01). Bảng nhỏ (vài chục dòng) nên đọc hết rồi dựng cây. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  const rows = await prisma.category.findMany({
    select: { id: true, parentId: true, name: true, slug: true, position: true },
  })
  return buildCategoryTree(rows)
}

export async function listSports(): Promise<SportItem[]> {
  return prisma.sport.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
  })
}
