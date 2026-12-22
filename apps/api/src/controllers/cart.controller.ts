import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import { clearCart, getCart, removeCartItem, setCartItem } from '../services/cart.service.ts'
import { parseInput } from '../utils/validate.ts'
import { cartSkuParamsSchema, setCartItemSchema } from '../validators/cart.schema.ts'

export const getMyCart: RequestHandler = async (req, res) => {
  res.json(await getCart(authOf(req).userId))
}

export const putCartItem: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(cartSkuParamsSchema, req.params)
  const { quantity } = parseInput(setCartItemSchema, req.body)
  res.json(await setCartItem(authOf(req).userId, skuId, quantity))
}

export const deleteCartItem: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(cartSkuParamsSchema, req.params)
  await removeCartItem(authOf(req).userId, skuId)
  res.status(204).end()
}

export const deleteMyCart: RequestHandler = async (req, res) => {
  await clearCart(authOf(req).userId)
  res.status(204).end()
}
