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
  const sorted = [...rows].sort(byPosition)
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
