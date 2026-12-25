import { Router } from 'express'
import {
  getAdminOrder,
  getAdminOrders,
  postAdminTransition,
  postRefund,
} from './order-admin.controller.ts'
import { getPromoCodes, patchPromoCode, postPromoCode } from './promo-code-admin.controller.ts'
import { getAdminReturns, postReturnTransition } from './return.controller.ts'

/** Route quản trị đơn hàng và mã giảm giá (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const orderAdminRouter: Router = Router()

orderAdminRouter.get('/admin/orders', getAdminOrders)
orderAdminRouter.get('/admin/orders/:code', getAdminOrder)
orderAdminRouter.post('/admin/orders/:code/transitions', postAdminTransition)
orderAdminRouter.post('/admin/orders/:code/payments/:paymentId/refund', postRefund)
orderAdminRouter.get('/admin/promo-codes', getPromoCodes)
orderAdminRouter.post('/admin/promo-codes', postPromoCode)
orderAdminRouter.patch('/admin/promo-codes/:id', patchPromoCode)
orderAdminRouter.get('/admin/returns', getAdminReturns)
orderAdminRouter.post('/admin/returns/:id/transitions', postReturnTransition)
