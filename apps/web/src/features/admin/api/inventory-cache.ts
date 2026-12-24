import type { QueryClient } from '@tanstack/react-query'
import { cartKeys } from '@/features/cart/index.ts'
import { productKeys } from '@/features/catalog/index.ts'

export const lowStockKeys = {
  all: ['me', 'admin', 'low-stock'] as const,
  list: (threshold: number, page: number) => [...lowStockKeys.all, threshold, page] as const,
}

export function refreshInventory(client: QueryClient) {
  for (const queryKey of [lowStockKeys.all, productKeys.all, cartKeys.all, cartKeys.guest]) {
    void client.invalidateQueries({ queryKey })
  }
}
