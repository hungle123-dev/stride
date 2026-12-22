import type { RequestHandler } from 'express'
import { getProductDetail, listProducts } from '../services/product.service.ts'
import { parseInput } from '../utils/validate.ts'
import { productListQuerySchema, productSlugParamsSchema } from '../validators/product.schema.ts'

export const getProducts: RequestHandler = async (req, res) => {
  const query = parseInput(productListQuerySchema, req.query)
  res.json(await listProducts(query))
}

export const getProduct: RequestHandler = async (req, res) => {
  const { slug } = parseInput(productSlugParamsSchema, req.params)
  res.json({ data: await getProductDetail(slug) })
}
