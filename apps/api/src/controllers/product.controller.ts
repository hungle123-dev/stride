import type { RequestHandler } from 'express'
import * as productService from '../services/product.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  productFacetsQuerySchema,
  productListQuerySchema,
  productSlugParamsSchema,
} from '../validators/product.schema.ts'

export const getProducts: RequestHandler = async (req, res) => {
  const query = parseInput(productListQuerySchema, req.query)
  res.json(await productService.listProducts(query, new Date()))
}

export const getFacets: RequestHandler = async (req, res) => {
  const filters = parseInput(productFacetsQuerySchema, req.query)
  res.json(await productService.getFacets(filters))
}

export const getProduct: RequestHandler = async (req, res) => {
  const { slug } = parseInput(productSlugParamsSchema, req.params)
  res.json(await productService.getProduct(slug, new Date()))
}
