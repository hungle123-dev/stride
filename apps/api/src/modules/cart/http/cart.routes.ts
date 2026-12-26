import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import {
  deleteCart,
  deleteCartItem,
  getCart,
  postCartMerge,
  postCartPreview,
  putCartItem,
} from './cart.controller.ts'

export const cartRouter: Router = Router()

cartRouter.get('/cart', authenticate, getCart)
// Công khai: khách chưa đăng nhập xem giá giỏ tạm, không đọc hay ghi giỏ của ai
cartRouter.post('/cart/preview', postCartPreview)
cartRouter.delete('/cart', authenticate, deleteCart)
cartRouter.put('/cart/items/:skuId', authenticate, putCartItem)
cartRouter.post('/cart/merge', authenticate, postCartMerge)
cartRouter.delete('/cart/items/:skuId', authenticate, deleteCartItem)
