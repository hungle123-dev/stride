import { buildCategoryTree, visibleCategories, type CategoryNode } from '../models/category-tree.ts'
import { findAllCategories } from '../repositories/category.repository.ts'
import { findAllSports, type SportRow } from '../repositories/sport.repository.ts'

/** Cây danh mục cho menu (FR-CAT-01). */
export async function listCategories(): Promise<CategoryNode[]> {
  return buildCategoryTree(visibleCategories(await findAllCategories()))
}

export async function listSports(): Promise<SportRow[]> {
  const sports = await findAllSports()
  return sports.filter((sport) => sport.isActive).map(({ isActive: _shown, ...sport }) => sport)
}
