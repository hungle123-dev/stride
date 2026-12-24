import { Router } from 'express'
import { getAdminReviews, patchAdminReview } from './review-admin.controller.ts'

/** Route quản trị đánh giá (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const reviewAdminRouter: Router = Router()

reviewAdminRouter.get('/admin/reviews', getAdminReviews)
reviewAdminRouter.patch('/admin/reviews/:id', patchAdminReview)
