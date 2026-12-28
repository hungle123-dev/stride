import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as cartService from '../services/cart.service.ts'
import {
  cartSkuParamsSchema,
  mergeCartSchema,
  previewCartSchema,
  setCartItemSchema,
} from './cart.schema.ts'

export const getCart: RequestHandler = async (req, res) => {
  res.json(await cartService.getCart(authOf(req).userId, new Date()))
}

export const postCartPreview: RequestHandler = async (req, res) => {
  const { items } = parseInput(previewCartSchema, req.body)
  res.json(await cartService.previewCart(items, new Date()))
}

export const putCartItem: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(cartSkuParamsSchema, req.params)
  const { quantity } = parseInput(setCartItemSchema, req.body)
  const item = { userId: authOf(req).userId, skuId, quantity, now: new Date() }
  res.json(await cartService.setCartItem(item))
}

export const postCartMerge: RequestHandler = async (req, res) => {
  const { items, mergeId } = parseInput(mergeCartSchema, req.body)
  const merge = { userId: authOf(req).userId, items, mergeId, now: new Date() }
  res.json(await cartService.mergeCart(merge))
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
