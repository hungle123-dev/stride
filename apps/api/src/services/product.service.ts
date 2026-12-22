import type { ProductFilters } from '../models/catalog.ts'
import { rollUpCategoryCounts, type CategoryFacet, type FacetCount } from '../models/facets.ts'
import { toProductCard, type ProductCard } from '../models/product-card.ts'
import { categoryPath, toProductDetail, type ProductDetail } from '../models/product-detail.ts'
import { findAllCategories } from '../repositories/category.repository.ts'
import {
  countByDimension,
  countProducts,
  findActiveProductBySlug,
  findPriceRange,
  findProductCards,
} from '../repositories/product.repository.ts'
import { findAllSports } from '../repositories/sport.repository.ts'
import { AppError } from '../utils/app-error.ts'
import type { ProductListQuery } from '../validators/product.schema.ts'

export interface Page<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

/** Danh sách thẻ sản phẩm, mỗi thẻ là một Colorway (FR-CAT-02 → 05, 09). */
export async function listProducts(
  { page, limit, sort, ...filters }: ProductListQuery,
  now: Date = new Date(),
): Promise<Page<ProductCard>> {
  const [total, rows] = await Promise.all([
    countProducts(filters),
    findProductCards(filters, { offset: (page - 1) * limit, limit, sort }),
  ])
  return {
    data: rows.map((row) => toProductCard(row, now)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

/**
 * Chi tiết sản phẩm (FR-CAT-07). Sản phẩm đã ẩn hoặc không còn phối màu đang bán thì coi như
 * không tồn tại (BR-13), để khách không mở được trang không mua được gì.
 */
export async function getProductDetail(
  slug: string,
  now: Date = new Date(),
): Promise<ProductDetail> {
  const product = await findActiveProductBySlug(slug)
  if (product === null || product.colorways.length === 0) {
    throw new AppError('NOT_FOUND', 404, { detail: `Không có sản phẩm "${slug}"` })
  }
  const path = categoryPath(await findAllCategories(), product.categoryId)
  return toProductDetail(product, path, now)
}

export interface ProductFacets {
  total: number
  gender: FacetCount[]
  category: CategoryFacet[]
  sport: (FacetCount & { name: string })[]
  size: FacetCount[]
  color: FacetCount[]
  onSale: number
  price: { min: number; max: number } | null
}

const toFacetCounts = (rows: { key: string; count: number }[]): FacetCount[] =>
  rows.map(({ key, count }) => ({ value: key, count }))

/**
 * Số lượng theo từng giá trị lọc, cho bộ lọc hiện tại. Mỗi nhóm bỏ qua bộ lọc của chính nó
 * (disjunctive): đang chọn màu Đen thì nhóm màu vẫn đếm các màu khác, để khách chọn thêm được;
 * số của một giá trị bằng tổng kết quả nếu chọn thêm giá trị đó.
 */
export async function getProductFacets(filters: ProductFilters): Promise<ProductFacets> {
  const without = (...keys: (keyof ProductFilters)[]): ProductFilters => {
    const copy = { ...filters }
    for (const key of keys) delete copy[key]
    return copy
  }
  const [total, gender, category, sport, size, color, onSale, price, categories, sports] =
    await Promise.all([
      countProducts(filters),
      countByDimension(without('gender'), 'gender'),
      countByDimension(without('category'), 'category'),
      countByDimension(without('sport'), 'sport'),
      countByDimension(without('size'), 'size'),
      countByDimension(without('color'), 'color'),
      countProducts({ ...without('onSale'), onSale: true }),
      findPriceRange(without('minPrice', 'maxPrice')),
      findAllCategories(),
      findAllSports(),
    ])
  const sportNames = new Map(sports.map((s) => [s.slug, s.name]))
  return {
    total,
    gender: toFacetCounts(gender),
    category: rollUpCategoryCounts(categories, new Map(category.map((r) => [r.key, r.count]))),
    sport: toFacetCounts(sport).map((f) => ({ ...f, name: sportNames.get(f.value) ?? f.value })),
    size: toFacetCounts(size),
    color: toFacetCounts(color),
    onSale,
    price,
  }
}
