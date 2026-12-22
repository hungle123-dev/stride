import { Router } from 'express'
import {
  deleteCartItem,
  deleteMyCart,
  getMyCart,
  putCartItem,
} from '../controllers/cart.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const cartRouter: Router = Router()

cartRouter.get('/cart', authenticate, getMyCart)
cartRouter.delete('/cart', authenticate, deleteMyCart)
cartRouter.put('/cart/items/:skuId', authenticate, putCartItem)
cartRouter.delete('/cart/items/:skuId', authenticate, deleteCartItem)
