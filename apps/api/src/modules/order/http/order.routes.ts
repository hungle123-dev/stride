import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import {
  getOrder,
  getOrders,
  postCancellation,
  postCheckoutQuote,
  postDropOrder,
  postOrder,
  postPayment,
} from './order.controller.ts'
import { getOrderReturns, postOrderReturn } from './return.controller.ts'

export const orderRouter: Router = Router()

orderRouter.post('/checkout/quote', authenticate, postCheckoutQuote)
orderRouter.post('/orders', authenticate, postOrder)
orderRouter.get('/orders', authenticate, getOrders)
orderRouter.post('/drops/:id/orders', authenticate, postDropOrder)
orderRouter.get('/orders/:code', authenticate, getOrder)
orderRouter.post('/orders/:code/cancellation', authenticate, postCancellation)
orderRouter.post('/orders/:code/payments', authenticate, postPayment)
orderRouter.get('/orders/:code/returns', authenticate, getOrderReturns)
orderRouter.post('/orders/:code/returns', authenticate, postOrderReturn)
