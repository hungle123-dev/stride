import { apiRequest, type Paged } from '@/lib/api-client.ts'
import type { ProductCardData } from '@/types/api.ts'

/** FR-FAV-02: mới thêm trước, mỗi dòng là thẻ sản phẩm như trang danh sách. */
export function fetchFavorites(
  page: number,
  signal?: AbortSignal,
): Promise<Paged<ProductCardData>> {
  return apiRequest<Paged<ProductCardData>>(`/me/favorites?page=${page}`, { signal })
}
