import { apiRequest, type Paged } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.7, phần "Đánh giá"
export interface AdminReview {
  id: string
  rating: number
  comment: string | null
  isHidden: boolean
  createdAt: string
  updatedAt: string
  product: { slug: string; name: string }
  author: { fullName: string; email: string }
}

/** Bộ lọc trên URL; chuỗi rỗng là không lọc. */
export interface AdminReviewFilters {
  /** Slug sản phẩm */
  /** Một phần tên sản phẩm */
  q: string
  /** `VISIBLE` hay `HIDDEN` */
  status: string
  page: number
}

const ADMIN_REVIEWS_PER_PAGE = 20

export function fetchAdminReviews(
  { page, ...filters }: AdminReviewFilters,
  signal?: AbortSignal,
): Promise<Paged<AdminReview>> {
  const params = new URLSearchParams({ page: String(page), limit: String(ADMIN_REVIEWS_PER_PAGE) })
  for (const [key, value] of Object.entries(filters)) if (value !== '') params.set(key, value)
  return apiRequest(`/admin/reviews?${params}`, { signal })
}

/** BR-21: chỉ ẩn hay hiện, không sửa lời của khách. */
export function setReviewHidden(id: string, isHidden: boolean): Promise<AdminReview> {
  return apiRequest(`/admin/reviews/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { isHidden },
  })
}
