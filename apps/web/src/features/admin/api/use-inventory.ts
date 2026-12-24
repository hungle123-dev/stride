import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api-client.ts'
import { fetchLowStock, fetchSkus, setStock, type SkuFilters } from './admin-inventory-api.ts'
import type { AdminProduct, AdminSku } from './admin-products-api.ts'
import { adminProductKeys } from './use-admin-products.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const lowStockKeys = {
  all: ['me', 'admin', 'low-stock'] as const,
  list: (threshold: number, page: number) => [...lowStockKeys.all, threshold, page] as const,
}

export function useLowStock(threshold: number, page: number) {
  return useQuery({
    queryKey: lowStockKeys.list(threshold, page),
    queryFn: ({ signal }) => fetchLowStock({ threshold, page }, signal),
    placeholderData: keepPreviousData,
  })
}

export function useSkus(filters: SkuFilters) {
  return useQuery({
    queryKey: [...lowStockKeys.all, 'skus', filters] as const,
    queryFn: ({ signal }) => fetchSkus(filters, signal),
    placeholderData: keepPreviousData,
  })
}

/** Tồn và `version` hiện tại khi lần sửa bị từ chối vì `version` cũ (FR-ADM-03), nếu đúng là vậy. */
export function stockConflict(error: unknown): { stock: number; version: number } | undefined {
  if (!(error instanceof ApiError) || error.code !== 'VERSION_CONFLICT') return undefined
  const { stock, version } = error.details[0] ?? {}
  return typeof stock === 'number' && typeof version === 'number' ? { stock, version } : undefined
}

const withSku = (product: AdminProduct, sku: AdminSku): AdminProduct => ({
  ...product,
  colorways: product.colorways.map((colorway) => ({
    ...colorway,
    skus: colorway.skus.map((s) => (s.id === sku.id ? { ...s, ...sku } : s)),
  })),
})

/**
 * Đặt tồn một size kèm `version` đang thấy. Lưu được hay bị từ chối vì `version` cũ thì đều ghi
 * số mới vào cache: lần lưu sau gửi đúng `version`, không bị từ chối mãi.
 */
export function useSetStock() {
  const queryClient = useQueryClient()
  const remember = (sku: AdminSku) => {
    queryClient.setQueriesData<AdminProduct>(
      { queryKey: adminProductKeys.details() },
      (product) => product && withSku(product, sku),
    )
    void queryClient.invalidateQueries({ queryKey: lowStockKeys.all })
  }
  return useMutation({
    mutationFn: ({ sku, stock }: { sku: AdminSku; stock: number }) =>
      setStock(sku.id, { stock, version: sku.version }),
    onSuccess: remember,
    onError: (error, { sku }) => {
      const current = stockConflict(error)
      if (current) remember({ ...sku, ...current })
    },
  })
}
