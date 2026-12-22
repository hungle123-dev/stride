import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import { cancelMyOrder } from '../services/order-cancellation.service.ts'
import { getMyOrder, listMyOrders, placeOrder } from '../services/order.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  cancelOrderSchema,
  orderCodeParamsSchema,
  orderHeadersSchema,
  orderListQuerySchema,
  placeOrderSchema,
} from '../validators/order.schema.ts'

export const postOrder: RequestHandler = async (req, res) => {
  const headers = parseInput(orderHeadersSchema, req.headers)
  const idempotencyKey = headers['idempotency-key']
  const input = parseInput(placeOrderSchema, req.body)
  const { order, replayed } = await placeOrder({
    userId: authOf(req).userId,
    idempotencyKey,
    input,
    now: new Date(),
  })
  res.status(replayed ? 200 : 201).json(order)
}

export const getMyOrders: RequestHandler = async (req, res) => {
  const query = parseInput(orderListQuerySchema, req.query)
  res.json(await listMyOrders(authOf(req).userId, query))
}

export const getMyOrderByCode: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  res.json(await getMyOrder(authOf(req).userId, code))
}

export const postCancellation: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  // Body không bắt buộc: không gửi gì nghĩa là huỷ không ghi lý do.
  const { reason } = parseInput(cancelOrderSchema, req.body ?? {})
  const userId = authOf(req).userId
  res.json(await cancelMyOrder({ userId, code, reason: reason ?? null, now: new Date() }))
}
