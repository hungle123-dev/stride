import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import { getAdminReviews, patchAdminReview } from './review-admin.controller.ts'

const moderateReviews = requirePermission('review:moderate')

/** Route quản trị đánh giá (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const reviewAdminRouter: Router = Router()

reviewAdminRouter.get('/admin/reviews', moderateReviews, getAdminReviews)
reviewAdminRouter.patch('/admin/reviews/:id', moderateReviews, patchAdminReview)
