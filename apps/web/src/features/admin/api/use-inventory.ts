import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, type Paged } from '@/lib/api-client.ts'
import { fetchSkus, setStock, type SkuFilters, type SkuRow } from './admin-inventory-api.ts'
import type { AdminProduct, AdminSku } from './admin-products-api.ts'
import { lowStockKeys, refreshInventory } from './inventory-cache.ts'
import { adminProductKeys } from './use-admin-products.ts'

/** Số size sắp hết cho thanh bên. */
export function useLowStockCount(enabled: boolean) {
  return useQuery({
    queryKey: lowStockKeys.count(),
    enabled,
    queryFn: ({ signal }) => fetchSkus({ q: '', stock: 'low', page: 1 }, signal),
    select: (skus) => skus.meta.total,
  })
}

export function useSkus(filters: SkuFilters) {
  return useQuery({
    queryKey: [...lowStockKeys.skus, filters] as const,
    queryFn: ({ signal }) => fetchSkus(filters, signal),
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
    skus: colorway.skus.map((s) =>
      s.id === sku.id && sku.version >= s.version ? { ...s, ...sku } : s,
    ),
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
    queryClient.setQueriesData<Paged<SkuRow>>(
      { queryKey: lowStockKeys.skus },
      (page) =>
        page && {
          ...page,
          data: page.data.map((row) =>
            row.id === sku.id && sku.version >= row.version
              ? { ...row, stock: sku.stock, version: sku.version }
              : row,
          ),
        },
    )
    refreshInventory(queryClient)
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
