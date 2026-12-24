import { buildCategoryTree, type CategoryNode, type CategoryRow } from './category-tree.ts'

export interface FacetCount {
  value: string
  count: number
}

export interface CategoryFacet {
  slug: string
  name: string
  count: number
}

/**
 * Cộng số phối màu của mỗi danh mục lên mọi danh mục cha (FR-CAT-02: mở "Giày" thấy cả hàng
 * của "Giày chạy bộ"). Mỗi sản phẩm thuộc đúng một danh mục nên cộng không bị đếm trùng.
 * Trả theo thứ tự duyệt cây (cha trước con), bỏ danh mục có 0 kết quả.
 */
export function rollUpCategoryCounts(
  rows: readonly CategoryRow[],
  directCounts: ReadonlyMap<string, number>,
): CategoryFacet[] {
  const result: CategoryFacet[] = []
  const visit = (node: CategoryNode): number => {
    const entry: CategoryFacet = { slug: node.slug, name: node.name, count: 0 }
    result.push(entry)
    const childTotal = node.children.reduce((sum, child) => sum + visit(child), 0)
    entry.count = (directCounts.get(node.id) ?? 0) + childTotal
    return entry.count
  }
  for (const root of buildCategoryTree(rows)) visit(root)
  return result.filter((entry) => entry.count > 0)
}
