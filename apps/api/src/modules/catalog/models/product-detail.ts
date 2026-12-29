import { discountPercent } from '../../../shared/models/pricing.ts'
import { colorwayBadges, type Badge } from './badges.ts'
import type { ColorFamily, Gender } from './catalog.ts'
import type { CategoryRow } from './category-tree.ts'
import { stockStatus, type StockStatus } from './stock-status.ts'

/** Dữ liệu đọc từ database cho trang chi tiết; chỉ gồm phối màu đang bán. */
export interface ProductDetailRow {
  slug: string
  name: string
  description: string | null
  gender: Gender
  attributes: unknown
  categoryId: string
  sports: { name: string; slug: string }[]
  colorways: {
    styleCode: string
    name: string
    colors: ColorFamily[]
    price: number
    salePrice: number | null
    releasedAt: Date
    images: { url: string; alt: string }[]
    skus: { id: string; size: string; stock: number }[]
    drops: { id: string }[]
  }[]
}

export interface ProductDetail {
  slug: string
  name: string
  description: string | null
  gender: Gender
  attributes: unknown
  categoryPath: { name: string; slug: string }[]
  sports: { name: string; slug: string }[]
  colorways: {
    styleCode: string
    name: string
    colors: ColorFamily[]
    price: number
    salePrice: number | null
    discountPercent: number | null
    badges: Badge[]
    isSoldOut: boolean
    /** Có đợt mở bán chưa kết thúc: mua ngay thay cho giỏ (FR-DROP-02) */
    hasDrop: boolean
    images: { url: string; alt: string }[]
    sizes: { skuId: string; size: string; stockStatus: StockStatus }[]
  }[]
}

/** Đường dẫn từ gốc tới danh mục `id`, để dựng breadcrumb. Dừng nếu gặp vòng lặp. */
export function categoryPath(rows: readonly CategoryRow[], id: string): CategoryRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const path: CategoryRow[] = []
  let current = byId.get(id)
  while (current !== undefined && !path.includes(current)) {
    path.unshift(current)
    current = current.parentId === null ? undefined : byId.get(current.parentId)
  }
  return path
}

/**
 * Dựng phản hồi trang chi tiết (FR-CAT-07). Số tồn chỉ dùng để tính trạng thái,
 * không bao giờ được trả ra (FR-CAT-08).
 */
export function toProductDetail(
  row: ProductDetailRow,
  path: readonly CategoryRow[],
  now: Date,
): ProductDetail {
  return {
    slug: row.slug,
    name: row.name,
    description: row.description,
    gender: row.gender,
    attributes: row.attributes,
    categoryPath: path.map(({ name, slug }) => ({ name, slug })),
    sports: row.sports,
    colorways: row.colorways.map((colorway) => {
      const isSoldOut = colorway.skus.every((sku) => sku.stock <= 0)
      return {
        styleCode: colorway.styleCode,
        name: colorway.name,
        colors: colorway.colors,
        price: colorway.price,
        salePrice: colorway.salePrice,
        discountPercent: discountPercent(colorway),
        badges: colorwayBadges({ ...colorway, soldOut: isSoldOut }, now),
        isSoldOut,
        hasDrop: colorway.drops.length > 0,
        images: colorway.images,
        sizes: colorway.skus.map((sku) => ({
          skuId: sku.id,
          size: sku.size,
          stockStatus: stockStatus(sku.stock),
        })),
      }
    }),
  }
}
