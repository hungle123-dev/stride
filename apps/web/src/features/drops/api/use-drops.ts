import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { retryTransient } from '@/lib/api-client.ts'
import { browser } from '@/lib/browser.ts'
import { buyDrop, fetchDrops } from './drops-api.ts'

const dropKeys = { all: ['drops'] as const }
/** Đang mở thì hỏi lại để khách thấy size vừa hết hay vừa được trả lại */
const REFRESH_MS = 5000
/** Cả nghìn máy đang chờ giờ mở không hỏi lại cùng một mili giây; cố định để hẹn giờ không bị đặt lại */
const OPEN_JITTER_MS = Math.random() * 1000
/** `setTimeout` chỉ nhận tối đa khoảng 24 ngày */
const MAX_WAIT_MS = 3_600_000

export function useDrops(enabled = true) {
  return useQuery({
    queryKey: dropKeys.all,
    enabled,
    queryFn: ({ signal }) => fetchDrops(signal),
    // Trang sản phẩm chờ câu trả lời này mới hiện phần mua: lỗi thì bán bình thường ngay
    retry: false,
    refetchInterval: (query) => {
      const drops = query.state.data
      if (!drops?.data.length) return false
      const waits = drops.data.map((drop) => Date.parse(drop.opensAt) - Date.parse(drops.now))
      // Chưa mở thì hẹn đúng giờ mở sớm nhất, không thì trang mở sẵn giữ số cũ mãi
      if (waits.some((wait) => wait <= 0)) return REFRESH_MS
      return Math.min(Math.min(...waits) + OPEN_JITTER_MS, MAX_WAIT_MS)
    },
  })
}

export function useBuyDrop() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: buyDrop,
    // Ở đây chứ không ở lời gọi `mutate`: nút bấm có dựng lại thì vẫn chuyển sang VNPay
    onSuccess: ({ code, paymentUrl }) =>
      browser.assign(paymentUrl ?? `/tai-khoan/don-hang/${code}`),
    // Mất phản hồi thì gửi lại cùng key: server trả đúng đơn đã tạo (FR-ORD-04)
    retry: retryTransient,
    onSettled: () => queryClient.invalidateQueries({ queryKey: dropKeys.all }),
  })
}
