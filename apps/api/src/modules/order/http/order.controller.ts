import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as checkoutService from '../services/checkout.service.ts'
import * as dropPurchaseService from '../services/drop-purchase.service.ts'
import * as orderCancellationService from '../services/order-cancellation.service.ts'
import * as orderPlacementService from '../services/order-placement.service.ts'
import * as orderService from '../services/order.service.ts'
import * as paymentRetryService from '../services/payment-retry.service.ts'
import {
  cancelOrderSchema,
  checkoutQuoteSchema,
  dropOrderParamsSchema,
  dropOrderSchema,
  orderCodeParamsSchema,
  orderHeadersSchema,
  orderListQuerySchema,
  placeOrderSchema,
} from './order.schema.ts'

export const postOrder: RequestHandler = async (req, res) => {
  const headers = parseInput(orderHeadersSchema, req.headers)
  const idempotencyKey = headers['idempotency-key']
  const input = parseInput(placeOrderSchema, req.body)
  const { order, paymentUrl, replayed } = await orderPlacementService.placeOrder({
    userId: authOf(req).userId,
    idempotencyKey,
    input,
    now: new Date(),
    clientIp: req.ip ?? null,
  })
  res.status(replayed ? 200 : 201).json({ ...order, paymentUrl })
}

export const postDropOrder: RequestHandler = async (req, res) => {
  const headers = parseInput(orderHeadersSchema, req.headers)
  const { id } = parseInput(dropOrderParamsSchema, req.params)
  const input = parseInput(dropOrderSchema, req.body)
  const { order, paymentUrl, replayed } = await dropPurchaseService.placeDropOrder({
    userId: authOf(req).userId,
    dropId: id,
    idempotencyKey: headers['idempotency-key'],
    input,
    now: new Date(),
    clientIp: req.ip ?? null,
  })
  res.status(replayed ? 200 : 201).json({ ...order, paymentUrl })
}

export const postCheckoutQuote: RequestHandler = async (req, res) => {
  // Body trống nghĩa là báo giá với các lựa chọn mặc định
  const input = parseInput(checkoutQuoteSchema, req.body ?? {})
  res.json(
    await checkoutService.quoteCheckout({ userId: authOf(req).userId, input, now: new Date() }),
  )
}

export const postPayment: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  const { order, paymentUrl } = await paymentRetryService.retryPayment({
    userId: authOf(req).userId,
    code,
    now: new Date(),
    clientIp: req.ip ?? null,
  })
  res.status(201).json({ ...order, paymentUrl })
}

export const getOrders: RequestHandler = async (req, res) => {
  const query = parseInput(orderListQuerySchema, req.query)
  res.json(await orderService.listMyOrders(authOf(req).userId, query))
}

export const getOrder: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  res.json(await orderService.getMyOrder(authOf(req).userId, code))
}

export const postCancellation: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  // Body không bắt buộc: không gửi gì nghĩa là huỷ không ghi lý do.
  const { reason } = parseInput(cancelOrderSchema, req.body ?? {})
  const userId = authOf(req).userId
  res.json(
    await orderCancellationService.cancelOrder({
      userId,
      code,
      reason: reason ?? null,
      now: new Date(),
    }),
  )
}
