import { Router } from 'express'
import {
  getAdminOrder,
  getAdminOrders,
  postAdminTransition,
  postRefund,
} from './order-admin.controller.ts'

/** Route quản trị đơn hàng (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const orderAdminRouter: Router = Router()

orderAdminRouter.get('/admin/orders', getAdminOrders)
orderAdminRouter.get('/admin/orders/:code', getAdminOrder)
orderAdminRouter.post('/admin/orders/:code/transitions', postAdminTransition)
orderAdminRouter.post('/admin/orders/:code/payments/:paymentId/refund', postRefund)
