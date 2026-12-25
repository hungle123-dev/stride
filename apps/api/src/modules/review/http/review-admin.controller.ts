import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as reviewAdminService from '../services/review-admin.service.ts'
import {
  adminReviewListQuerySchema,
  reviewIdParamsSchema,
  reviewVisibilitySchema,
} from './review-admin.schema.ts'

export const getAdminReviews: RequestHandler = async (req, res) => {
  res.json(
    await reviewAdminService.listAdminReviews(parseInput(adminReviewListQuerySchema, req.query)),
  )
}

export const patchAdminReview: RequestHandler = async (req, res) => {
  const { id } = parseInput(reviewIdParamsSchema, req.params)
  const { isHidden } = parseInput(reviewVisibilitySchema, req.body)
  res.json(await reviewAdminService.setReviewVisibility(id, isHidden, authOf(req).userId))
}
