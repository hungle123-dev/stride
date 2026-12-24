import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import { deleteMyReview, getMyReview, getReviews, putMyReview } from './review.controller.ts'

export const reviewRouter: Router = Router()

reviewRouter.get('/products/:slug/reviews/me', authenticate, getMyReview)
reviewRouter.put('/products/:slug/reviews/me', authenticate, putMyReview)
reviewRouter.delete('/products/:slug/reviews/me', authenticate, deleteMyReview)
reviewRouter.get('/products/:slug/reviews', getReviews)
