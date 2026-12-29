import { apiRequest, type Paged } from '@/lib/api-client.ts'
import type { AdminSku } from './admin-products-api.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Tồn kho"
export interface SkuRow extends AdminSku {
  isActive: boolean
  /** Số đã đặt, chưa giao cho vận chuyển */
  awaiting: number
  colorway: {
    id: string
    styleCode: string
    name: string
    product: { id: string; name: string }
    image: { url: string; alt: string } | null
  }
}

const SKUS_PER_PAGE = 20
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
  const params = new URLSearchParams({ page: String(page), limit: String(SKUS_PER_PAGE) })
  if (q !== '') params.set('q', q)
  if (stock !== '') params.set('stock', stock)
  return apiRequest(`/admin/skus?${params}`, { signal })
}
