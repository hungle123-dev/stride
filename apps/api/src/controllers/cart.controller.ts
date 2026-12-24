import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import * as cartService from '../services/cart.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  cartSkuParamsSchema,
  guestCartSchema,
  setCartItemSchema,
} from '../validators/cart.schema.ts'

export const getCart: RequestHandler = async (req, res) => {
  res.json(await cartService.getCart(authOf(req).userId))
}

export const putCartItem: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(cartSkuParamsSchema, req.params)
  const { quantity } = parseInput(setCartItemSchema, req.body)
  res.json(await cartService.setCartItem({ userId: authOf(req).userId, skuId, quantity }))
}

export const previewCart: RequestHandler = async (req, res) => {
  const { items } = parseInput(guestCartSchema, req.body)
  res.json(await cartService.previewCart(items))
}

export const mergeCart: RequestHandler = async (req, res) => {
  const { items } = parseInput(guestCartSchema, req.body)
  res.json(await cartService.mergeCart(authOf(req).userId, items))
}

export const deleteCartItem: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(cartSkuParamsSchema, req.params)
  await cartService.deleteCartItem(authOf(req).userId, skuId)
  res.status(204).end()
}

export const deleteCart: RequestHandler = async (req, res) => {
  await cartService.deleteCart(authOf(req).userId)
  res.status(204).end()
}
