import { useMutation } from '@tanstack/react-query'
import { ApiError, apiRequest } from '@/lib/api-client.ts'

export const isRestocked = (error: unknown) =>
  error instanceof ApiError && error.code === 'SIZE_IN_STOCK'

/** `onRestocked`: size đã có hàng, trang đang giữ số cũ nên phải tải lại. */
export function useSubscribeStockAlert(onRestocked: () => void) {
  return useMutation({
    // `size` không gửi đi: giữ lại để lời báo ghi đúng size khi nó đã rời danh sách size hết
    mutationFn: ({ skuId }: { skuId: string; size: string }) =>
      apiRequest<void>('/me/stock-alerts', { method: 'POST', body: { skuId } }),
    onError: (error) => {
      if (isRestocked(error)) onRestocked()
    },
  })
}
