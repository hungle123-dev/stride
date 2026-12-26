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
  res.json(await cartService.getCart(authOf(req).userId))
}

export const postCartPreview: RequestHandler = async (req, res) => {
  const { items } = parseInput(previewCartSchema, req.body)
  res.json(await cartService.previewCart(items))
}

export const putCartItem: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(cartSkuParamsSchema, req.params)
  const { quantity } = parseInput(setCartItemSchema, req.body)
  res.json(await cartService.setCartItem({ userId: authOf(req).userId, skuId, quantity }))
}

export const postCartMerge: RequestHandler = async (req, res) => {
  const { items, mergeId } = parseInput(mergeCartSchema, req.body)
  res.json(await cartService.mergeCart(authOf(req).userId, items, mergeId))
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
