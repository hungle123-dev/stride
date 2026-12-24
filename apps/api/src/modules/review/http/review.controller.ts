import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { slugParamsSchema } from '../../../shared/http/params.schema.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as reviewService from '../services/review.service.ts'
import { reviewInputSchema, reviewListQuerySchema } from './review.schema.ts'

export const getMyReview: RequestHandler = async (req, res) => {
  const { slug } = parseInput(slugParamsSchema, req.params)
  res.json(await reviewService.getMyReview(authOf(req).userId, slug))
}

export const putMyReview: RequestHandler = async (req, res) => {
  const { slug } = parseInput(slugParamsSchema, req.params)
  const input = parseInput(reviewInputSchema, req.body)
  const { review, created } = await reviewService.saveMyReview(authOf(req).userId, slug, input)
  res.status(created ? 201 : 200).json(review)
}

export const deleteMyReview: RequestHandler = async (req, res) => {
  const { slug } = parseInput(slugParamsSchema, req.params)
  await reviewService.deleteMyReview(authOf(req).userId, slug)
  res.status(204).end()
}

export const getReviews: RequestHandler = async (req, res) => {
  const { slug } = parseInput(slugParamsSchema, req.params)
  const query = parseInput(reviewListQuerySchema, req.query)
  res.json(await reviewService.listReviews(slug, query))
}
