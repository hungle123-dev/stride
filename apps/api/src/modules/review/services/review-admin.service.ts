import { notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import type { AdminReviewListQuery } from '../http/review-admin.schema.ts'
import { ratingChange } from '../models/review.ts'
import {
  countAdminReviews,
  findAdminReviews,
  lockReviewById,
  updateReviewHidden,
  type AdminReviewRow,
} from '../repositories/review-admin.repository.ts'
import { updateProductRating } from '../repositories/review.repository.ts'

export type AdminReview = Omit<AdminReviewRow, 'user'> & {
  author: { fullName: string; email: string }
}

const toAdminReview = ({ user, ...review }: AdminReviewRow): AdminReview => ({
  ...review,
  author: user,
})

/** FR-REV-05: lọc theo sản phẩm và trạng thái, mới nhất trước. */
export async function listAdminReviews({
  page,
  limit,
  ...filters
}: AdminReviewListQuery): Promise<Page<AdminReview>> {
  const [total, rows] = await Promise.all([
    countAdminReviews(filters),
    findAdminReviews(filters, pageWindow({ page, limit })),
  ])
  return toPage(rows.map(toAdminReview), { page, limit }, total)
}

/**
 * Ẩn hay hiện lại một đánh giá (BR-21). Điểm của sản phẩm đổi trong cùng transaction; đặt lại
 * đúng trạng thái đang có thì không đổi gì, nên bấm hai lần không trừ điểm hai lần.
 */
export function setReviewVisibility(
  id: string,
  isHidden: boolean,
  actorId: string,
): Promise<AdminReview> {
  return runInTransaction(async (tx) => {
    const before = await lockReviewById(id, tx)
    if (before === null) throw notFound('đánh giá')
    const after = await updateReviewHidden(id, isHidden, tx)
    await updateProductRating(before.productId, ratingChange(before, { ...before, isHidden }), tx)
    if (before.isHidden !== isHidden) {
      const log = { actorId, targetId: id, targetLabel: after.product.name }
      const change = { before: { isHidden: before.isHidden }, after: { isHidden } }
      await recordAudit({ ...log, ...change, action: 'review.visibility' }, tx)
    }
    return toAdminReview(after)
  })
}

export { countReviewsCreatedSince } from '../repositories/review-admin.repository.ts'
