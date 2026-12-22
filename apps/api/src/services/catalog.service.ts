import { buildCategoryTree, type CategoryNode } from '../models/category-tree.ts'
import { findAllCategories } from '../repositories/category.repository.ts'
import { findAllSports, type SportRow } from '../repositories/sport.repository.ts'

/** Cây danh mục cho menu (FR-CAT-01). */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  return buildCategoryTree(await findAllCategories())
}

export async function listSports(): Promise<SportRow[]> {
  return findAllSports()
}
