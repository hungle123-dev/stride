import { apiRequest } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.7, phần "Danh mục và môn"
export type TaxonomyKind = 'categories' | 'sports'

export interface TaxonomyEntry {
  id: string
  name: string
  slug: string
  position: number
  isActive: boolean
  productCount: number
  /** Chỉ danh mục có; null là cấp một */
  parentId?: string | null
}

export type TaxonomyInput = Partial<
  Pick<TaxonomyEntry, 'name' | 'position' | 'isActive' | 'parentId'>
>

export async function fetchTaxonomy(
  kind: TaxonomyKind,
  signal?: AbortSignal,
): Promise<TaxonomyEntry[]> {
  const { data } = await apiRequest<{ data: TaxonomyEntry[] }>(`/admin/${kind}`, { signal })
  return data
}

/** Không có `id` thì tạo mới. */
export function saveTaxonomy(
  kind: TaxonomyKind,
  { id, ...input }: TaxonomyInput & { id?: string },
): Promise<TaxonomyEntry> {
  const path = `/admin/${kind}`
  return id === undefined
    ? apiRequest(path, { method: 'POST', body: input })
    : apiRequest(`${path}/${encodeURIComponent(id)}`, { method: 'PATCH', body: input })
}
