import { Router } from 'express'
import {
  deleteMyReview,
  getMyReview,
  getReviews,
  putMyReview,
} from '../controllers/review.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const reviewRouter: Router = Router()

reviewRouter.get('/products/:slug/reviews/me', authenticate, getMyReview)
reviewRouter.put('/products/:slug/reviews/me', authenticate, putMyReview)
reviewRouter.delete('/products/:slug/reviews/me', authenticate, deleteMyReview)
reviewRouter.get('/products/:slug/reviews', getReviews)
