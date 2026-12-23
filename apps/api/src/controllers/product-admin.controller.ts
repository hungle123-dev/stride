import type { RequestHandler } from 'express'
import * as colorwayAdminService from '../services/colorway-admin.service.ts'
import * as productAdminService from '../services/product-admin.service.ts'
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
  res.json(
    await productAdminService.listAdminProducts(parseInput(adminProductListQuerySchema, req.query)),
  )
}

export const postAdminProduct: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(await productAdminService.createProduct(parseInput(createProductSchema, req.body)))
}

export const getAdminProduct: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  res.json(await productAdminService.getAdminProduct(id))
}

export const patchAdminProduct: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  res.json(await productAdminService.updateProduct(id, parseInput(updateProductSchema, req.body)))
}

export const postAdminColorway: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  const input = parseInput(createColorwaySchema, req.body)
  res
    .status(201)
    .json(await colorwayAdminService.createColorway({ productId: id, input, now: new Date() }))
}

export const patchAdminColorway: RequestHandler = async (req, res) => {
  const { id } = parseInput(colorwayIdParamsSchema, req.params)
  res.json(
    await colorwayAdminService.updateColorway(id, parseInput(updateColorwaySchema, req.body)),
  )
}

export const postAdminSku: RequestHandler = async (req, res) => {
  const { id } = parseInput(colorwayIdParamsSchema, req.params)
  res
    .status(201)
    .json(await colorwayAdminService.createSku(id, parseInput(createSkuSchema, req.body)))
}
