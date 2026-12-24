import { useInfiniteQuery } from '@tanstack/react-query'
import { fetchReviews } from './reviews-api.ts'

export const reviewKeys = {
  all: (slug: string) => ['products', slug, 'reviews'] as const,
}

/**
 * Nạp thêm từng trang thay vì đổi `?page`: danh sách nằm cuối trang chi tiết, đổi URL thì trang
 * cuộn lên đầu và khách mất chỗ đang đọc.
 */
export function useReviews(slug: string) {
  return useInfiniteQuery({
    queryKey: reviewKeys.all(slug),
    queryFn: ({ pageParam, signal }) => fetchReviews(slug, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
  })
}
