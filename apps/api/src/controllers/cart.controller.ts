import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import { getCart } from '../services/cart.service.ts'

export const getMyCart: RequestHandler = async (req, res) => {
  res.json(await getCart(authOf(req).userId))
}
