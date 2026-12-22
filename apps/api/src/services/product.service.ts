import { toProductCard, type ProductCard } from '../models/product-card.ts'
import { categoryPath, toProductDetail, type ProductDetail } from '../models/product-detail.ts'
import { findAllCategories } from '../repositories/category.repository.ts'
import {
  countProducts,
  findActiveProductBySlug,
  findProductCards,
} from '../repositories/product.repository.ts'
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
