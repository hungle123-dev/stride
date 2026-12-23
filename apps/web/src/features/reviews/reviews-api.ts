import { apiRequest, type Paged } from '../../shared/api-client.ts'

// Định dạng phản hồi ở docs/05-api.md mục 4.2 (REV-01).
export interface ProductReview {
  id: string
  author: string
  rating: number
  comment: string | null
  createdAt: string
}

export interface ReviewPage extends Paged<ProductReview> {
  summary: {
    rating: { average: number; count: number } | null
    byStars: { stars: number; count: number }[]
  }
}

export function fetchReviews(
  slug: string,
  page: number,
  signal?: AbortSignal,
): Promise<ReviewPage> {
  return apiRequest<ReviewPage>(
    `/products/${encodeURIComponent(slug)}/reviews?page=${page}&limit=10`,
    { signal },
  )
}
