import { Router } from 'express'
import {
  deleteCart,
  deleteCartItem,
  getCart,
  mergeCart,
  putCartItem,
} from '../controllers/cart.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const cartRouter: Router = Router()

cartRouter.get('/cart', authenticate, getCart)
cartRouter.delete('/cart', authenticate, deleteCart)
cartRouter.put('/cart/items/:skuId', authenticate, putCartItem)
cartRouter.post('/cart/merge', authenticate, mergeCart)
cartRouter.delete('/cart/items/:skuId', authenticate, deleteCartItem)
