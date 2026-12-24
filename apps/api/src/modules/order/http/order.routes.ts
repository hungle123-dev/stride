import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import {
  getOrder,
  getOrders,
  postCancellation,
  postCheckoutQuote,
  postOrder,
  postPayment,
} from './order.controller.ts'

export const orderRouter: Router = Router()

orderRouter.post('/checkout/quote', authenticate, postCheckoutQuote)
orderRouter.post('/orders', authenticate, postOrder)
orderRouter.get('/orders', authenticate, getOrders)
orderRouter.get('/orders/:code', authenticate, getOrder)
orderRouter.post('/orders/:code/cancellation', authenticate, postCancellation)
orderRouter.post('/orders/:code/payments', authenticate, postPayment)
