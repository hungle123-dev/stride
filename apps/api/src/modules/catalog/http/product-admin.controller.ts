import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as colorwayAdminService from '../services/colorway-admin.service.ts'
import * as productAdminService from '../services/product-admin.service.ts'
import { skuIdParamsSchema } from './inventory.schema.ts'
import {
  adminProductListQuerySchema,
  colorwayIdParamsSchema,
  createColorwaySchema,
  createProductSchema,
  createSkuSchema,
  productIdParamsSchema,
  updateColorwaySchema,
  updateProductSchema,
  updateSkuSchema,
} from './product-admin.schema.ts'

export const getAdminProducts: RequestHandler = async (req, res) => {
  res.json(
    await productAdminService.listAdminProducts(parseInput(adminProductListQuerySchema, req.query)),
  )
}

export const postAdminProduct: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json(
      await productAdminService.createProduct(
        parseInput(createProductSchema, req.body),
        authOf(req).userId,
      ),
    )
}

export const getAdminProduct: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  res.json(await productAdminService.getAdminProduct(id))
}

export const patchAdminProduct: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  const input = parseInput(updateProductSchema, req.body)
  res.json(await productAdminService.updateProduct(id, input, authOf(req).userId))
}

export const postAdminColorway: RequestHandler = async (req, res) => {
  const { id } = parseInput(productIdParamsSchema, req.params)
  const input = parseInput(createColorwaySchema, req.body)
  res.status(201).json(
    await colorwayAdminService.createColorway({
      productId: id,
      input,
      now: new Date(),
      actorId: authOf(req).userId,
    }),
  )
}

export const patchAdminColorway: RequestHandler = async (req, res) => {
  const { id } = parseInput(colorwayIdParamsSchema, req.params)
  const input = parseInput(updateColorwaySchema, req.body)
  res.json(await colorwayAdminService.updateColorway(id, input, authOf(req).userId))
}

export const postAdminSku: RequestHandler = async (req, res) => {
  const { id } = parseInput(colorwayIdParamsSchema, req.params)
  const input = parseInput(createSkuSchema, req.body)
  res.status(201).json(await colorwayAdminService.createSku(id, input, authOf(req).userId))
}

export const patchAdminSku: RequestHandler = async (req, res) => {
  const { id } = parseInput(skuIdParamsSchema, req.params)
  const input = parseInput(updateSkuSchema, req.body)
  res.json(await colorwayAdminService.updateSku(id, input, authOf(req).userId))
}
