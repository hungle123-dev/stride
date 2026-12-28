import type { CategoryNode } from '@/features/catalog/api/categories-api.ts'
import type { Sport } from '@/features/catalog/api/sports-api.ts'
import type { MultiKey } from '@/features/catalog/utils/listing-params.ts'
import { COLOR_LABELS, GENDER_LABELS, labelOf } from '@/utils/labels.ts'

/** Tên hiện cho khách của một giá trị lọc trên URL; danh mục, môn lấy từ danh sách của chúng. */
export function filterName(
  key: MultiKey,
  value: string,
  { tree, sports }: { tree: CategoryNode[]; sports: Sport[] },
): string {
  if (key === 'gender') return labelOf(GENDER_LABELS, value)
  if (key === 'color') return labelOf(COLOR_LABELS, value)
  if (key === 'category') {
    const nodes = tree.flatMap((root) => [root, ...root.children])
    return nodes.find((node) => node.slug === value)?.name ?? value
  }
  if (key === 'sport') return sports.find((sport) => sport.slug === value)?.name ?? value
  return value
}
