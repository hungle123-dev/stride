import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import {
  getAdminOrder,
  getAdminOrders,
  getReconciliations,
  patchTracking,
  postAdminTransition,
  postPaymentReview,
  postRefund,
} from './order-admin.controller.ts'
import { getPromoCodes, patchPromoCode, postPromoCode } from './promo-code-admin.controller.ts'
import { getAdminReturns, postReturnTransition } from './return.controller.ts'

const manageOrders = requirePermission('order:manage')
const recordRefunds = requirePermission('refund:record')
const managePromos = requirePermission('promo:manage')
const manageReturns = requirePermission('return:manage')

/** Route quản trị đơn hàng và mã giảm giá (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const orderAdminRouter: Router = Router()

orderAdminRouter.get('/admin/orders', manageOrders, getAdminOrders)
orderAdminRouter.get('/admin/orders/:code', manageOrders, getAdminOrder)
orderAdminRouter.post('/admin/orders/:code/transitions', manageOrders, postAdminTransition)
orderAdminRouter.patch('/admin/orders/:code/tracking', manageOrders, patchTracking)
orderAdminRouter.post('/admin/orders/:code/payments/:paymentId/refund', recordRefunds, postRefund)
orderAdminRouter.post(
  '/admin/orders/:code/payments/:paymentId/review',
  recordRefunds,
  postPaymentReview,
)
orderAdminRouter.get('/admin/payment-reconciliations', recordRefunds, getReconciliations)
orderAdminRouter.get('/admin/promo-codes', managePromos, getPromoCodes)
orderAdminRouter.post('/admin/promo-codes', managePromos, postPromoCode)
orderAdminRouter.patch('/admin/promo-codes/:id', managePromos, patchPromoCode)
orderAdminRouter.get('/admin/returns', manageReturns, getAdminReturns)
orderAdminRouter.post('/admin/returns/:id/transitions', manageReturns, postReturnTransition)
