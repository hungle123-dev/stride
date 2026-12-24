import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import { deleteCart, deleteCartItem, getCart, mergeCart, putCartItem } from './cart.controller.ts'

export const cartRouter: Router = Router()

cartRouter.get('/cart', authenticate, getCart)
cartRouter.delete('/cart', authenticate, deleteCart)
cartRouter.put('/cart/items/:skuId', authenticate, putCartItem)
cartRouter.post('/cart/merge', authenticate, mergeCart)
cartRouter.delete('/cart/items/:skuId', authenticate, deleteCartItem)
