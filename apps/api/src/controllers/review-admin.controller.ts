import type { RequestHandler } from 'express'
import * as reviewAdminService from '../services/review-admin.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  adminReviewListQuerySchema,
  reviewIdParamsSchema,
  reviewVisibilitySchema,
} from '../validators/review-admin.schema.ts'

export const getAdminReviews: RequestHandler = async (req, res) => {
  res.json(
    await reviewAdminService.listAdminReviews(parseInput(adminReviewListQuerySchema, req.query)),
  )
}

export const patchAdminReview: RequestHandler = async (req, res) => {
  const { id } = parseInput(reviewIdParamsSchema, req.params)
  const { isHidden } = parseInput(reviewVisibilitySchema, req.body)
  res.json(await reviewAdminService.setReviewVisibility(id, isHidden))
}
