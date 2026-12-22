import type { RequestHandler } from 'express'
import { listProducts } from '../services/product.service.ts'
import { parseInput } from '../utils/validate.ts'
import { productListQuerySchema } from '../validators/product.schema.ts'

export const getProducts: RequestHandler = async (req, res) => {
  const query = parseInput(productListQuerySchema, req.query)
  res.json(await listProducts(query))
}
