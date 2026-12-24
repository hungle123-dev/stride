import type { CategoryNode } from '@/features/catalog/api/categories-api.ts'
import { GENDER_LABELS, labelOf } from '@/utils/labels.ts'
import { productListPath } from './catalog-links.ts'
import { selectedValues } from './listing-params.ts'

export interface Crumb {
  label: string
  to: string
}

/**
 * Tiêu đề và đường dẫn của trang danh sách theo bộ lọc: "Giày nam", "Hàng nữ", "Hàng giảm giá".
 * Chọn từ hai danh mục hay hai giới tính trở lên thì phần đó không vào tiêu đề.
 */
export function listingTitle(
  params: URLSearchParams,
  categories: CategoryNode[],
): { title: string; crumbs: Crumb[] } {
  const q = params.get('q')
  if (q) return { title: `Kết quả cho "${q}"`, crumbs: [] }

  const genders = selectedValues(params, 'gender')
  const gender = genders.length === 1 ? genders[0] : undefined
  const genderLabel = gender === undefined ? undefined : labelOf(GENDER_LABELS, gender)
  const slugs = selectedValues(params, 'category')
  const root = categories.find(
    (node) => slugs.length === 1 && [node, ...node.children].some((c) => c.slug === slugs[0]),
  )
  const child = root?.children.find((node) => node.slug === slugs[0])

  const crumbs: Crumb[] = []
  if (genderLabel !== undefined)
    crumbs.push({ label: genderLabel, to: productListPath({ gender }) })
  if (root !== undefined && child !== undefined) {
    crumbs.push({ label: root.name, to: productListPath({ gender, category: root.slug }) })
  }
  return { title: titleOf(params, child?.name ?? root?.name, genderLabel), crumbs }
}

function titleOf(params: URLSearchParams, category?: string, gender?: string): string {
  if (category !== undefined) return gender ? `${category} ${gender.toLowerCase()}` : category
  if (gender !== undefined) return `Hàng ${gender.toLowerCase()}`
  if (params.get('onSale') === 'true') return 'Hàng giảm giá'
  return params.get('sort') === 'newest' ? 'Hàng mới về' : 'Sản phẩm'
}
