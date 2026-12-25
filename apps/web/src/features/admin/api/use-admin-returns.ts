import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAdminReturns, moveReturn, type AdminReturnFilters } from './admin-returns-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const adminReturnKeys = {
  all: ['me', 'admin', 'returns'] as const,
  list: (filters: AdminReturnFilters) => [...adminReturnKeys.all, filters] as const,
}

export function useAdminReturns(filters: AdminReturnFilters) {
  return useQuery({
    queryKey: adminReturnKeys.list(filters),
    queryFn: ({ signal }) => fetchAdminReturns(filters, signal),
  })
}

/** Đổi xong hay bị từ chối (người khác vừa xử lý) đều nạp lại danh sách. */
export function useMoveReturn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: moveReturn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminReturnKeys.all }),
  })
}
