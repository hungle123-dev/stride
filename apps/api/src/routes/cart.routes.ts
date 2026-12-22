import { Router } from 'express'
import { getMyCart } from '../controllers/cart.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const cartRouter: Router = Router()

cartRouter.get('/cart', authenticate, getMyCart)
