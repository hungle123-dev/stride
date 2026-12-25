import type { QueryClient } from '@tanstack/react-query'
import { cartKeys } from '@/features/cart/index.ts'
import { productKeys } from '@/features/catalog/index.ts'

export const lowStockKeys = {
  all: ['me', 'admin', 'low-stock'] as const,
  /** Bảng trang tồn kho: xếp theo tồn nên tải lại ngay là dòng vừa sửa nhảy chỗ. */
  skus: ['me', 'admin', 'low-stock', 'skus'] as const,
  list: (threshold: number, page: number) => [...lowStockKeys.all, threshold, page] as const,
}

export function refreshInventory(client: QueryClient) {
  // Bảng tồn kho đang mở chỉ đánh dấu cũ; tải lại khi đổi bộ lọc hay mở lại trang
  void client.invalidateQueries({ queryKey: lowStockKeys.skus, refetchType: 'none' })
  void client.invalidateQueries({
    queryKey: lowStockKeys.all,
    predicate: ({ queryKey }) => queryKey[3] !== 'skus',
  })
  for (const queryKey of [productKeys.all, cartKeys.all, cartKeys.guest]) {
    void client.invalidateQueries({ queryKey })
  }
}
