import { apiRequest, type Paged } from '../../shared/api-client.ts'
import type { ProductCardData } from '../catalog/index.ts'

// Tách khỏi favorites-api.ts: thẻ sản phẩm (catalog/) dùng nút tim, nên phần nút tim không được
// import ngược catalog/. Chỉ trang "Yêu thích" cần kiểu thẻ.

/** FR-FAV-02: mới thêm trước, mỗi dòng là thẻ sản phẩm như trang danh sách. */
export function fetchFavorites(
  page: number,
  signal?: AbortSignal,
): Promise<Paged<ProductCardData>> {
  return apiRequest<Paged<ProductCardData>>(`/me/favorites?page=${page}`, { signal })
}
