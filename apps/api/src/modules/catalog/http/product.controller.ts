import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import * as productService from '../services/product.service.ts'
import {
  productFacetsQuerySchema,
  productListQuerySchema,
  productPairingsQuerySchema,
  productSlugParamsSchema,
} from './product.schema.ts'

export const getProducts: RequestHandler = async (req, res) => {
  const query = parseInput(productListQuerySchema, req.query)
  res.json(await productService.listProducts(query, new Date()))
}

export const getFacets: RequestHandler = async (req, res) => {
  const filters = parseInput(productFacetsQuerySchema, req.query)
  res.json(await productService.getFacets(filters))
}

export const getPairings: RequestHandler = async (req, res) => {
  const { for: slugs, limit } = parseInput(productPairingsQuerySchema, req.query)
  res.json(await productService.listPairings({ slugs, limit }, new Date()))
}

export const getProduct: RequestHandler = async (req, res) => {
  const { slug } = parseInput(productSlugParamsSchema, req.params)
  res.json(await productService.getProduct(slug, new Date()))
}
