import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { retryTransient } from '@/lib/api-client.ts'
import { buyDrop, fetchDrops } from './drops-api.ts'

const dropKeys = { all: ['drops'] as const }
/** Đang mở thì hỏi lại để khách thấy size vừa hết hay vừa được trả lại */
const REFRESH_MS = 5000

export function useDrops() {
  return useQuery({
    queryKey: dropKeys.all,
    queryFn: ({ signal }) => fetchDrops(signal),
    // Trang sản phẩm chờ câu trả lời này mới hiện phần mua: lỗi thì bán bình thường ngay
    retry: false,
    refetchInterval: (query) => {
      const drops = query.state.data
      const open = drops?.data.some((drop) => drop.opensAt <= drops.now)
      return open ? REFRESH_MS : false
    },
  })
}

export function useBuyDrop() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: buyDrop,
    // Mất phản hồi thì gửi lại cùng key: server trả đúng đơn đã tạo (FR-ORD-04)
    retry: retryTransient,
    onSettled: () => queryClient.invalidateQueries({ queryKey: dropKeys.all }),
  })
}
