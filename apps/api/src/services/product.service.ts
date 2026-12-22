import { toProductCard, type ProductCard } from '../models/product-card.ts'
import { countProducts, findProductCards } from '../repositories/product.repository.ts'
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
