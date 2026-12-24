import { pageWindow, toPage, type Page } from '../models/page.ts'
import { toProductCard, type ProductCard } from '../models/product-card.ts'
import {
  countFavorites,
  countVisibleFavorites,
  deleteFavoriteBySlug,
  findFavoriteCards,
  findFavoriteSlugs,
  hasFavorite,
  insertFavorite,
} from '../repositories/favorite.repository.ts'
import { findVisibleProductId } from '../repositories/product-detail.repository.ts'
import { AppError, notFound } from '../utils/app-error.ts'
import { withUserLock } from './user-lock.service.ts'

/** BR-22 */
export const MAX_FAVORITES = 100

/**
 * Thêm sản phẩm vào danh sách yêu thích (FR-FAV-01). Đã có thì không làm gì, kể cả khi danh
 * sách đã đủ 100. Khoá theo khách để hai request cùng lúc không cùng đếm được 99 dòng.
 */
export function addFavorite(userId: string, slug: string): Promise<void> {
  return withUserLock(userId, async (tx) => {
    const productId = await findVisibleProductId(slug, tx)
    // Sản phẩm đã ẩn cũng 404 như trang chi tiết: khách không thấy thì không thêm được
    if (productId === null) throw notFound('sản phẩm')
    if (await hasFavorite(userId, productId, tx)) return
    if ((await countFavorites(userId, tx)) >= MAX_FAVORITES) {
      throw new AppError('FAVORITES_FULL', {
        detail: `Danh sách yêu thích đã đủ ${MAX_FAVORITES} sản phẩm. Hãy bỏ bớt trước khi thêm.`,
      })
    }
    await insertFavorite(userId, productId, tx)
  })
}

/** Bỏ sản phẩm khỏi danh sách; không có thì cũng coi là xong (FR-FAV-01). */
export function removeFavorite(userId: string, slug: string): Promise<void> {
  return deleteFavoriteBySlug(userId, slug)
}

/** Danh sách yêu thích, mới thêm trước, mỗi dòng là thẻ của phối màu đầu tiên (FR-FAV-02). */
export async function listFavorites(
  userId: string,
  { page, limit }: { page: number; limit: number },
  now: Date,
): Promise<Page<ProductCard>> {
  const [total, rows] = await Promise.all([
    countVisibleFavorites(userId),
    findFavoriteCards(userId, pageWindow({ page, limit })),
  ])
  return toPage(
    rows.map((row) => toProductCard(row, now)),
    { page, limit },
    total,
  )
}

/** FR-FAV-03 */
export function listFavoriteSlugs(userId: string): Promise<string[]> {
  return findFavoriteSlugs(userId)
}
