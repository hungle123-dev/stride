import { useMutation } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client.ts'

export function useSubscribeStockAlert() {
  return useMutation({
    mutationFn: (skuId: string) =>
      apiRequest<void>('/me/stock-alerts', { method: 'POST', body: { skuId } }),
  })
}
