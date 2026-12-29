import { apiRequest, type Paged } from '@/lib/api-client.ts'
import type { Badge, ProductCardData } from '@/types/api.ts'
import type { Gender } from '@/utils/labels.ts'

// Định dạng phản hồi ở docs/05-api.md mục 4.2.
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'

interface FacetCount {
  value: string
  count: number
}

export interface ProductFacets {
  total: number
  gender: FacetCount[]
  category: { slug: string; name: string; count: number }[]
  sport: (FacetCount & { name: string })[]
  size: FacetCount[]
  color: FacetCount[]
  onSale: number
  price: { min: number; max: number } | null
}

export interface SizeOption {
  skuId: string
  size: string
  stockStatus: StockStatus
}

export interface Colorway {
  styleCode: string
  name: string
  colors: string[]
  price: number
  salePrice: number | null
  discountPercent: number | null
  badges: Badge[]
  isSoldOut: boolean
  /** Có đợt mở bán chưa kết thúc (FR-DROP-02) */
  hasDrop: boolean
  images: { url: string; alt: string }[]
  sizes: SizeOption[]
}

export interface ProductDetail {
  slug: string
  name: string
  description: string | null
  gender: Gender
  categoryPath: { name: string; slug: string }[]
  sports: { name: string; slug: string }[]
  colorways: Colorway[]
}

export function fetchProducts(
  query: string,
  signal?: AbortSignal,
): Promise<Paged<ProductCardData>> {
  return apiRequest<Paged<ProductCardData>>(`/products?group=product${query ? `&${query}` : ''}`, {
    signal,
  })
}

export function fetchFacets(query: string, signal?: AbortSignal): Promise<ProductFacets> {
  return apiRequest<ProductFacets>(`/products/facets?group=product${query ? `&${query}` : ''}`, {
    signal,
  })
}

export function fetchProduct(slug: string, signal?: AbortSignal): Promise<ProductDetail> {
  return apiRequest<ProductDetail>(`/products/${encodeURIComponent(slug)}`, { signal })
}
