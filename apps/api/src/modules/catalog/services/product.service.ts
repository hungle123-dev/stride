import { notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { DAY_MS } from '../../../shared/models/vietnam-day.ts'
import type { ProductListQuery } from '../http/product.schema.ts'
import { BESTSELLER_DAYS, type ProductFilters } from '../models/catalog.ts'
import { visibleCategories } from '../models/category-tree.ts'
import { rollUpCategoryCounts, type CategoryFacet, type FacetCount } from '../models/facets.ts'
import { toProductCard, type ProductCard } from '../models/product-card.ts'
import { categoryPath, toProductDetail, type ProductDetail } from '../models/product-detail.ts'
import { findAllCategories } from '../repositories/category.repository.ts'
import { findPairingCards } from '../repositories/pairing.repository.ts'
import { findActiveProductBySlug } from '../repositories/product-detail.repository.ts'
import {
  countByDimension,
  countProducts,
  findPriceRange,
  findProductCards,
} from '../repositories/product.repository.ts'
import { findAllSports } from '../repositories/sport.repository.ts'

// Yêu thích và đánh giá tra sản phẩm, dựng thẻ qua catalog
export {
  findProductIdBySlug,
  findVisibleProductId,
} from '../repositories/product-detail.repository.ts'
export {
  countVisibleFavorites,
  findFavoriteCards,
} from '../repositories/favorite-card.repository.ts'

/** Danh sách thẻ sản phẩm, mặc định theo phối màu, group=product theo mẫu (FR-CAT-02 → 05, 09). */
export async function listProducts(
  { page, limit, sort, ...filters }: ProductListQuery,
  now: Date,
): Promise<Page<ProductCard>> {
  const soldSince = new Date(now.getTime() - BESTSELLER_DAYS * DAY_MS)
  const [total, rows] = await Promise.all([
    countProducts(filters),
    findProductCards(filters, { sort, soldSince }, pageWindow({ page, limit })),
  ])
  return toPage(
    rows.map((row) => toProductCard(row, now)),
    { page, limit },
    total,
  )
}

/** FR-CART-08: gợi ý phối cùng cho các sản phẩm đang có trong giỏ. */
export async function listPairings(
  { slugs, limit }: { slugs: string[]; limit: number },
  now: Date,
): Promise<{ data: ProductCard[] }> {
  const rows = slugs.length === 0 ? [] : await findPairingCards(slugs, limit)
  return { data: rows.map((row) => toProductCard(row, now)) }
}

/**
 * Chi tiết sản phẩm (FR-CAT-07). Sản phẩm đã ẩn hoặc không còn phối màu đang bán thì coi như
 * không tồn tại (BR-13), để khách không mở được trang không mua được gì.
 */
export async function getProduct(slug: string, now: Date): Promise<ProductDetail> {
  const product = await findActiveProductBySlug(slug)
  if (product === null || product.colorways.length === 0) {
    throw notFound('sản phẩm')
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
export async function getFacets(filters: ProductFilters): Promise<ProductFacets> {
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
  // Mục đang ẩn không hiện ở bộ lọc, nhưng hàng của nó vẫn được cộng vào danh mục cha
  const shown = new Set(visibleCategories(categories).map((c) => c.slug))
  const sportNames = new Map(sports.filter((s) => s.isActive).map((s) => [s.slug, s.name]))
  return {
    total,
    gender: toFacetCounts(gender),
    category: rollUpCategoryCounts(
      categories,
      new Map(category.map((r) => [r.key, r.count])),
    ).filter((entry) => shown.has(entry.slug)),
    sport: toFacetCounts(sport).flatMap((f) => {
      const name = sportNames.get(f.value)
      return name === undefined ? [] : [{ ...f, name }]
    }),
    size: toFacetCounts(size),
    color: toFacetCounts(color),
    onSale,
    price,
  }
}
