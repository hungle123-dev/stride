import type { TaxonomyEntry } from '@/features/admin/api/admin-taxonomy-api.ts'

/** Danh mục để chọn, mục con đứng ngay sau cha: "Giày › Chạy bộ". */
export function categoryOptions(entries: TaxonomyEntry[]): { slug: string; label: string }[] {
  const option = (entry: TaxonomyEntry, parent = '') => ({
    slug: entry.slug,
    label: `${parent}${entry.name}${entry.isActive ? '' : ' (đang ẩn)'}`,
  })
  return entries
    .filter((entry) => entry.parentId === null)
    .flatMap((root) => [
      option(root),
      ...entries
        .filter((entry) => entry.parentId === root.id)
        .map((child) => option(child, `${root.name} › `)),
    ])
}
