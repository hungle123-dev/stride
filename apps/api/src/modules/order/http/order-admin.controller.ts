import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as dailyReconciliationService from '../services/daily-reconciliation.service.ts'
import * as orderAdminTransitionService from '../services/order-admin-transition.service.ts'
import * as orderAdminService from '../services/order-admin.service.ts'
import * as paymentReviewService from '../services/payment-review.service.ts'
import * as refundService from '../services/refund.service.ts'
import {
  adminOrderListQuerySchema,
  paymentReviewSchema,
  refundParamsSchema,
  trackingSchema,
  transitionSchema,
} from './order-admin.schema.ts'
import { orderCodeParamsSchema } from './order.schema.ts'

export const getAdminOrders: RequestHandler = async (req, res) => {
  res.json(
    await orderAdminService.listAdminOrders(parseInput(adminOrderListQuerySchema, req.query)),
  )
}

export const getAdminOrder: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  res.json(await orderAdminService.getAdminOrder(code))
}

export const postAdminTransition: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  const input = parseInput(transitionSchema, req.body)
  res.json(
    await orderAdminTransitionService.transitionOrder({
      code,
      input,
      actorId: authOf(req).userId,
      now: new Date(),
    }),
  )
}

export const patchTracking: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  const input = parseInput(trackingSchema, req.body)
  const actorId = authOf(req).userId
  res.json(await orderAdminTransitionService.changeTrackingCode({ code, input, actorId }))
}

export const postRefund: RequestHandler = async (req, res) => {
  const { code, paymentId } = parseInput(refundParamsSchema, req.params)
  const actorId = authOf(req).userId
  res.json(await refundService.recordRefund({ code, paymentId, actorId, now: new Date() }))
}

export const postPaymentReview: RequestHandler = async (req, res) => {
  const { code, paymentId } = parseInput(refundParamsSchema, req.params)
  const input = parseInput(paymentReviewSchema, req.body)
  const actorId = authOf(req).userId
  const review = { code, paymentId, input, actorId, now: new Date() }
  res.json(await paymentReviewService.reviewSuspectPayment(review))
}

export const getReconciliations: RequestHandler = async (_req, res) => {
  res.json({ data: await dailyReconciliationService.listReconciliations() })
}
