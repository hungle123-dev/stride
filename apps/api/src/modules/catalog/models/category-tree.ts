export interface CategoryRow {
  id: string
  parentId: string | null
  name: string
  slug: string
  position: number
}

export interface CategoryNode {
  id: string
  name: string
  slug: string
  children: CategoryNode[]
}

/** Thứ tự hiển thị: theo `position`, trùng thì theo tên để kết quả luôn ổn định. */
function byPosition(a: CategoryRow, b: CategoryRow): number {
  return a.position - b.position || a.name.localeCompare(b.name, 'vi')
}

/**
 * Dựng cây từ danh sách phẳng (FR-CAT-01). Mọi danh mục đều có mặt, kể cả khi chưa có sản phẩm,
 * để menu không đổi hình dạng khi hàng tạm hết.
 */
export function buildCategoryTree(rows: readonly CategoryRow[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>()
  const sorted = rows.toSorted(byPosition)
  for (const row of sorted) {
    nodes.set(row.id, { id: row.id, name: row.name, slug: row.slug, children: [] })
  }
  const roots: CategoryNode[] = []
  for (const row of sorted) {
    const node = nodes.get(row.id) as CategoryNode
    const parent = row.parentId === null ? undefined : nodes.get(row.parentId)
    // Cha không có trong danh sách thì coi như gốc, thay vì làm mất cả nhánh.
    ;(parent?.children ?? roots).push(node)
  }
  return roots
}

/** Danh mục khách thấy (FR-ADM-15): đang bật, và cha (nếu có) cũng đang bật. */
export function visibleCategories<T extends CategoryRow & { isActive: boolean }>(
  rows: readonly T[],
): T[] {
  const hidden = new Set(rows.filter((row) => !row.isActive).map((row) => row.id))
  return rows.filter((row) => row.isActive && !hidden.has(row.parentId ?? ''))
}
