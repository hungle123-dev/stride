import { apiRequest } from '../../shared/api-client.ts'

const path = (slug: string) => `/me/favorites/${encodeURIComponent(slug)}`

/** FR-FAV-03: slug mọi sản phẩm yêu thích (tối đa 100), để tô nút tim. */
export async function fetchFavoriteSlugs(signal?: AbortSignal): Promise<string[]> {
  return (await apiRequest<{ data: string[] }>('/me/favorites/slugs', { signal })).data
}

/** Thêm hay bỏ đều idempotent ở server (FR-FAV-01), nên bấm lặp không sinh dòng thừa. */
export function setFavorite({ slug, favorite }: { slug: string; favorite: boolean }) {
  return apiRequest<void>(path(slug), { method: favorite ? 'PUT' : 'DELETE' })
}
