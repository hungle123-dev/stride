import type { RequestHandler } from 'express'
import { addColorway, addSku, updateColorway } from '../services/colorway-admin.service.ts'
import {
  createProduct,
  getAdminProduct,
  listAdminProducts,
  updateProduct,
} from '../services/product-admin.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  adminProductListQuerySchema,
  colorwayIdParamsSchema,
  createColorwaySchema,
  createProductSchema,
  createSkuSchema,
  productIdParamsSchema,
  updateColorwaySchema,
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

export const postAdminColorway: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  const input = parseInput(createColorwaySchema, req.body)
  res.status(201).json(await addColorway(id, input, new Date()))
}

export const patchAdminColorway: RequestHandler = async (req, res) => {
  const { id } = parseInput(colorwayIdParamsSchema, req.params)
  res.json(await updateColorway(id, parseInput(updateColorwaySchema, req.body)))
}

export const postAdminSku: RequestHandler = async (req, res) => {
  const { id } = parseInput(colorwayIdParamsSchema, req.params)
  res.status(201).json(await addSku(id, parseInput(createSkuSchema, req.body)))
}
