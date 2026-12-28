import { apiRequest, type Paged } from '@/lib/api-client.ts'
import type { Gender } from '@/utils/labels.ts'

// Định dạng ở docs/05-api.md mục 4.6

export interface AdminProductSummary {
  id: string
  name: string
  slug: string
  gender: Gender
  isActive: boolean
  updatedAt: string
  category: { slug: string; name: string }
  colorwayCount: number
  previews?: { styleCode: string; name: string; url: string | null }[]
}

export interface AdminSku {
  id: string
  size: string
  stock: number
  version: number
  /** false: size đã ẩn (BR-13) */
  isActive: boolean
}

export interface AdminColorway {
  id: string
  version: number
  styleCode: string
  name: string
  colors: string[]
  price: number
  salePrice: number | null
  isActive: boolean
  position: number
  images: { url: string; alt: string }[]
  skus: AdminSku[]
}

export interface AdminProduct {
  id: string
  version: number
  name: string
  slug: string
  description: string | null
  gender: Gender
  isActive: boolean
  createdAt: string
  updatedAt: string
  category: { slug: string; name: string }
  sports: { slug: string; name: string }[]
  colorways: AdminColorway[]
}

export interface ProductInput {
  name: string
  slug?: string
  description: string | null
  gender: Gender
  /** Bỏ trống khi chưa tải được danh sách: sửa thì giữ nguyên, tạo thì API đòi */
  category?: string
  /** Chỉ khi sửa: bản đang cầm, lệch thì 409 */
  version?: number
  /** Bỏ trống: giữ nguyên khi sửa, không môn nào khi tạo. */
  sports?: string[]
  isActive?: boolean
}

const ADMIN_PRODUCTS_PER_PAGE = 20

export function fetchAdminProducts(
  { q, page }: { q: string; page: number },
  signal?: AbortSignal,
): Promise<Paged<AdminProductSummary>> {
  const params = new URLSearchParams({ page: String(page), limit: String(ADMIN_PRODUCTS_PER_PAGE) })
  if (q !== '') params.set('q', q)
  return apiRequest(`/admin/products?${params}`, { signal })
}

export function fetchAdminProduct(id: string, signal?: AbortSignal): Promise<AdminProduct> {
  return apiRequest(`/admin/products/${encodeURIComponent(id)}`, { signal })
}

export function createProduct(input: ProductInput): Promise<AdminProduct> {
  return apiRequest('/admin/products', { method: 'POST', body: input })
}

export function updateProduct(id: string, patch: Partial<ProductInput>): Promise<AdminProduct> {
  return apiRequest(`/admin/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch })
}

export interface ColorwayInput {
  version?: number
  styleCode: string
  name: string
  colors: string[]
  price: number
  salePrice: number | null
  isActive: boolean
  images: { url: string; alt: string }[]
}

// Ba endpoint dưới đều trả chi tiết sản phẩm (05-api mục 4.6)
export function createColorway(productId: string, input: ColorwayInput): Promise<AdminProduct> {
  return apiRequest(`/admin/products/${encodeURIComponent(productId)}/colorways`, {
    method: 'POST',
    body: input,
  })
}

export function updateColorway(id: string, patch: Partial<ColorwayInput>): Promise<AdminProduct> {
  return apiRequest(`/admin/colorways/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch })
}

export function updateSku(skuId: string, patch: { isActive: boolean }): Promise<AdminProduct> {
  return apiRequest(`/admin/skus/${encodeURIComponent(skuId)}`, { method: 'PATCH', body: patch })
}

export function createSku(
  colorwayId: string,
  input: { size: string; stock: number },
): Promise<AdminProduct> {
  return apiRequest(`/admin/colorways/${encodeURIComponent(colorwayId)}/skus`, {
    method: 'POST',
    body: input,
  })
}
