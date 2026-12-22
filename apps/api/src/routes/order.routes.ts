import { Router } from 'express'
import { postOrder } from '../controllers/order.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const orderRouter: Router = Router()

orderRouter.post('/orders', authenticate, postOrder)
