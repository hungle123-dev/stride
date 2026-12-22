import { apiGet } from '../../shared/api-client.ts'

/** Một nút trong cây danh mục. Định dạng đề xuất ở docs/05-api.md mục 4.2; chốt ở CAT-01. */
export interface CategoryNode {
  id: string
  name: string
  slug: string
  children: CategoryNode[]
}

export async function fetchCategories(signal?: AbortSignal): Promise<CategoryNode[]> {
  const body = await apiGet<{ data: CategoryNode[] }>('/categories', signal ? { signal } : {})
  return body.data
}
