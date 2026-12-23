import { apiRequest } from '../../shared/api-client.ts'
import type { AdminSku, Paged } from './admin-products-api.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Tồn kho"
export interface LowStockRow extends AdminSku {
  colorway: { id: string; styleCode: string; name: string; product: { id: string; name: string } }
}

export const LOW_STOCK_PER_PAGE = 20
export const DEFAULT_THRESHOLD = 3

export function setStock(
  skuId: string,
  input: { stock: number; version: number },
): Promise<AdminSku> {
  return apiRequest(`/admin/skus/${encodeURIComponent(skuId)}/stock`, {
    method: 'PUT',
    body: input,
  })
}

export function fetchLowStock(
  { threshold, page }: { threshold: number; page: number },
  signal?: AbortSignal,
): Promise<Paged<LowStockRow>> {
  const params = new URLSearchParams({
    threshold: String(threshold),
    page: String(page),
    limit: String(LOW_STOCK_PER_PAGE),
  })
  return apiRequest(`/admin/skus/low-stock?${params}`, signal ? { signal } : {})
}
