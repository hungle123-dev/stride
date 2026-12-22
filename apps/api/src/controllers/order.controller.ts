import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import { placeOrder } from '../services/order.service.ts'
import { parseInput } from '../utils/validate.ts'
import { orderHeadersSchema, placeOrderSchema } from '../validators/order.schema.ts'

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
