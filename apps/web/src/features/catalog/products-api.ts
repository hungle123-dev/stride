import { apiRequest, type Paged } from '../../shared/api-client.ts'
import type { Gender } from '../../shared/labels.ts'

// Định dạng phản hồi ở docs/05-api.md mục 4.2.
export type Badge = 'NEW' | 'SALE' | 'SOLD_OUT'
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'

export interface ProductCard {
  productSlug: string
  styleCode: string
  name: string
  colorwayName: string
  subtitle: string
  image: { url: string; alt: string } | null
  price: number
  salePrice: number | null
  discountPercent: number | null
  colorwayCount: number
  badges: Badge[]
  isSoldOut: boolean
}

export interface FacetCount {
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

export function fetchProducts(query: string, signal?: AbortSignal): Promise<Paged<ProductCard>> {
  return apiRequest<Paged<ProductCard>>(`/products${query ? `?${query}` : ''}`, { signal })
}

export async function fetchFacets(query: string, signal?: AbortSignal): Promise<ProductFacets> {
  const path = `/products/facets${query ? `?${query}` : ''}`
  return (await apiRequest<{ data: ProductFacets }>(path, { signal })).data
}

export async function fetchProduct(slug: string, signal?: AbortSignal): Promise<ProductDetail> {
  const path = `/products/${encodeURIComponent(slug)}`
  return (await apiRequest<{ data: ProductDetail }>(path, { signal })).data
}
