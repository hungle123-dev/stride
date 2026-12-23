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

export interface MyReview {
  rating: number
  comment: string | null
  isHidden: boolean
  createdAt: string
  updatedAt: string
}

/** `canReview`: đã nhận ít nhất một đơn có sản phẩm này (BR-19). */
export interface MyReviewState {
  canReview: boolean
  review: MyReview | null
}

export interface ReviewInput {
  rating: number
  comment: string | null
}

const minePath = (slug: string) => `/products/${encodeURIComponent(slug)}/reviews/me`

export function fetchMyReview(slug: string, signal?: AbortSignal): Promise<MyReviewState> {
  return apiRequest<MyReviewState>(minePath(slug), { signal })
}

/** Chưa có thì tạo, có rồi thì sửa (BR-20): mỗi khách một đánh giá cho mỗi sản phẩm. */
export function saveMyReview(slug: string, input: ReviewInput): Promise<MyReview> {
  return apiRequest<MyReview>(minePath(slug), { method: 'PUT', body: input })
}

export function deleteMyReview(slug: string): Promise<void> {
  return apiRequest<void>(minePath(slug), { method: 'DELETE' })
}
