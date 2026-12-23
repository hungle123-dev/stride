import { Router } from 'express'
import { getMyReview, putMyReview } from '../controllers/review.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const reviewRouter: Router = Router()

reviewRouter.get('/products/:slug/reviews/me', authenticate, getMyReview)
reviewRouter.put('/products/:slug/reviews/me', authenticate, putMyReview)
