import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as inventoryService from '../services/inventory.service.ts'
import {
  lowStockQuerySchema,
  setStockSchema,
  skuIdParamsSchema,
  skuListQuerySchema,
} from './inventory.schema.ts'

export const putSkuStock: RequestHandler = async (req, res) => {
  const { id } = parseInput(skuIdParamsSchema, req.params)
  const input = parseInput(setStockSchema, req.body)
  res.json(await inventoryService.setStock(id, input, authOf(req).userId))
}

export const getLowStock: RequestHandler = async (req, res) => {
  res.json(await inventoryService.listLowStock(parseInput(lowStockQuerySchema, req.query)))
}

export const getSkus: RequestHandler = async (req, res) => {
  res.json(await inventoryService.listSkus(parseInput(skuListQuerySchema, req.query)))
}
