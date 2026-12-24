import { apiRequest, type Paged } from '@/lib/api-client.ts'
import type { AdminSku } from './admin-products-api.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Tồn kho"
export interface LowStockRow extends AdminSku {
  colorway: { id: string; styleCode: string; name: string; product: { id: string; name: string } }
}

const LOW_STOCK_PER_PAGE = 20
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

export interface SkuRow extends AdminSku {
  isActive: boolean
  colorway: LowStockRow['colorway'] & { image: { url: string; alt: string } | null }
}

export interface SkuFilters {
  q: string
  /** `all` (để trống), `low` (tồn ≤ 3) hoặc `out` */
  stock: string
  page: number
}

/** Mọi SKU cho trang tồn kho (FR-ADM-10), ít nhất trước. */
export function fetchSkus(
  { q, stock, page }: SkuFilters,
  signal?: AbortSignal,
): Promise<Paged<SkuRow>> {
  const params = new URLSearchParams({ page: String(page), limit: String(LOW_STOCK_PER_PAGE) })
  if (q !== '') params.set('q', q)
  if (stock !== '') params.set('stock', stock)
  return apiRequest(`/admin/skus?${params}`, { signal })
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
  return apiRequest(`/admin/skus/low-stock?${params}`, { signal })
}
