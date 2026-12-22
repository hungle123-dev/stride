import type { RequestHandler } from 'express'
import {
  createProduct,
  getAdminProduct,
  listAdminProducts,
  updateProduct,
} from '../services/product-admin.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  adminProductListQuerySchema,
  createProductSchema,
  productIdParamsSchema,
  updateProductSchema,
} from '../validators/product-admin.schema.ts'

export const getAdminProducts: RequestHandler = async (req, res) => {
  res.json(await listAdminProducts(parseInput(adminProductListQuerySchema, req.query)))
}

export const postAdminProduct: RequestHandler = async (req, res) => {
  res.status(201).json(await createProduct(parseInput(createProductSchema, req.body)))
}

export const getAdminProductById: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  res.json(await getAdminProduct(id))
}

export const patchAdminProduct: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  res.json(await updateProduct(id, parseInput(updateProductSchema, req.body)))
}
