import { Router } from 'express'
import {
  getMyOrderByCode,
  getMyOrders,
  postCancellation,
  postOrder,
} from '../controllers/order.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const orderRouter: Router = Router()

orderRouter.post('/orders', authenticate, postOrder)
orderRouter.get('/orders', authenticate, getMyOrders)
orderRouter.get('/orders/:code', authenticate, getMyOrderByCode)
orderRouter.post('/orders/:code/cancellation', authenticate, postCancellation)
