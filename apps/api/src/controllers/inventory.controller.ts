import type { RequestHandler } from 'express'
import * as inventoryService from '../services/inventory.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  lowStockQuerySchema,
  setStockSchema,
  skuIdParamsSchema,
} from '../validators/inventory.schema.ts'

export const putSkuStock: RequestHandler = async (req, res) => {
  const { id } = parseInput(skuIdParamsSchema, req.params)
  res.json(await inventoryService.setStock(id, parseInput(setStockSchema, req.body)))
}

export const getLowStock: RequestHandler = async (req, res) => {
  res.json(await inventoryService.listLowStock(parseInput(lowStockQuerySchema, req.query)))
}
