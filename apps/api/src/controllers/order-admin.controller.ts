import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import * as orderAdminTransitionService from '../services/order-admin-transition.service.ts'
import * as orderAdminService from '../services/order-admin.service.ts'
import * as refundService from '../services/refund.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  adminOrderListQuerySchema,
  refundParamsSchema,
  transitionSchema,
} from '../validators/order-admin.schema.ts'
import { orderCodeParamsSchema } from '../validators/order.schema.ts'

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
      userId: authOf(req).userId,
      now: new Date(),
    }),
  )
}

export const postRefund: RequestHandler = async (req, res) => {
  const { code, paymentId } = parseInput(refundParamsSchema, req.params)
  const userId = authOf(req).userId
  res.json(await refundService.recordRefund({ code, paymentId, userId, now: new Date() }))
}
