import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAdminReviews, setReviewHidden, type AdminReviewFilters } from './admin-reviews-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const adminReviewKeys = {
  all: ['me', 'admin', 'reviews'] as const,
  list: (filters: AdminReviewFilters) => [...adminReviewKeys.all, filters] as const,
}

export function useAdminReviews(filters: AdminReviewFilters) {
  return useQuery({
    queryKey: adminReviewKeys.list(filters),
    queryFn: ({ signal }) => fetchAdminReviews(filters, signal),
    placeholderData: keepPreviousData,
  })
}

/** Ẩn, hiện xong thì nạp lại danh sách: có thể dòng đó không còn khớp bộ lọc trạng thái. */
export function useSetReviewHidden() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isHidden }: { id: string; isHidden: boolean }) =>
      setReviewHidden(id, isHidden),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminReviewKeys.all }),
  })
}
