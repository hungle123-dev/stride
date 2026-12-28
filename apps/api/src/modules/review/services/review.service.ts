import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { productRating, type ProductRating } from '../../../shared/models/rating.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { findProductIdBySlug, findVisibleProductId } from '../../catalog/index.ts'
import type { ReviewInput } from '../http/review.schema.ts'
import { ratingChange, shortName, starCounts, type StarCount } from '../models/review.ts'
import {
  countVisibleByStars,
  deleteReviewById,
  findOwnReview,
  findProductRating,
  findVisibleReviews,
  hasDeliveredPurchase,
  insertReview,
  lockOwnReview,
  updateProductRating,
  updateReviewById,
  type OwnReviewRow,
} from '../repositories/review.repository.ts'

export type MyReview = Omit<OwnReviewRow, 'id'>

const toMyReview = ({ id: _id, ...review }: OwnReviewRow): MyReview => review

async function visibleProductId(slug: string, db?: Db): Promise<string> {
  const productId = await findVisibleProductId(slug, db)
  // Như trang chi tiết: sản phẩm đã ẩn thì coi như không tồn tại (BR-13)
  if (productId === null) throw notFound('sản phẩm')
  return productId
}

/** Khách có được đánh giá không (BR-19) và đánh giá hiện có, để web hiện form điền sẵn. */
export async function getMyReview(
  userId: string,
  slug: string,
): Promise<{ canReview: boolean; review: MyReview | null }> {
  const productId = await visibleProductId(slug)
  const [canReview, review] = await Promise.all([
    hasDeliveredPurchase(userId, productId),
    findOwnReview(productId, userId),
  ])
  return { canReview, review: review === null ? null : toMyReview(review) }
}

/**
 * Viết hay sửa đánh giá của mình (FR-REV-01, BR-20). Đánh giá đang bị ẩn thì sửa xong vẫn ẩn:
 * khách không tự hiện lại được đánh giá nhân viên đã ẩn (BR-21). Điểm của sản phẩm đổi trong
 * cùng transaction (FR-REV-03).
 */
export function saveMyReview(
  userId: string,
  slug: string,
  input: ReviewInput,
): Promise<{ review: MyReview; created: boolean }> {
  return withUserLock(userId, async (tx) => {
    const productId = await visibleProductId(slug, tx)
    if (!(await hasDeliveredPurchase(userId, productId, tx))) {
      throw new AppError('REVIEW_NOT_ALLOWED', {
        detail: 'Chỉ khách đã nhận sản phẩm này mới đánh giá được.',
      })
    }
    const before = await lockOwnReview(productId, userId, tx)
    const after =
      before === null
        ? await insertReview({ productId, userId, ...input }, tx)
        : await updateReviewById(before.id, input, tx)
    await updateProductRating(productId, ratingChange(before, after), tx)
    return { review: toMyReview(after), created: before === null }
  })
}

/** Xoá đánh giá của mình; không có thì cũng coi là xong. Được xoá cả khi sản phẩm đã ẩn. */
export function deleteMyReview(userId: string, slug: string): Promise<void> {
  return withUserLock(userId, async (tx) => {
    const productId = await findProductIdBySlug(slug, tx)
    if (productId === null) return
    const before = await lockOwnReview(productId, userId, tx)
    if (before === null) return
    // Xoá rồi viết lại sẽ hiện trở lại, nên đánh giá bị ẩn không xoá được (BR-21)
    if (before.isHidden) {
      throw new AppError('REVIEW_NOT_ALLOWED', {
        detail: 'Đánh giá đang bị ẩn nên không xoá được.',
      })
    }
    await deleteReviewById(before.id, tx)
    await updateProductRating(productId, ratingChange(before, null), tx)
  })
}

export interface PublicReview {
  id: string
  /** FR-REV-04: tên rút gọn, không có email */
  author: string
  rating: number
  comment: string | null
  createdAt: Date
}

export type ReviewPage = Page<PublicReview> & {
  summary: { rating: ProductRating | null; byStars: StarCount[] }
}

/**
 * Đánh giá đang hiện của một sản phẩm, mới nhất trước, kèm điểm và số theo từng mức sao
 * (FR-REV-02, BR-21). Điểm lấy từ số giữ sẵn trên sản phẩm, cùng con số với thẻ ở trang danh sách.
 */
export async function listReviews(
  slug: string,
  { page, limit }: { page: number; limit: number },
): Promise<ReviewPage> {
  const productId = await visibleProductId(slug)
  const [rating, byStars, rows] = await Promise.all([
    findProductRating(productId),
    countVisibleByStars(productId),
    findVisibleReviews(productId, pageWindow({ page, limit })),
  ])
  const data = rows.map(({ authorName, ...review }) => ({
    ...review,
    author: shortName(authorName),
  }))
  return {
    ...toPage(data, { page, limit }, rating.ratingCount),
    summary: {
      rating: productRating(rating.ratingSum, rating.ratingCount),
      byStars: starCounts(byStars),
    },
  }
}
