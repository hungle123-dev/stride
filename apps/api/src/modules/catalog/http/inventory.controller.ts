import type { RequestHandler } from 'express'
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
  res.json(await inventoryService.setStock(id, parseInput(setStockSchema, req.body)))
}

export const getLowStock: RequestHandler = async (req, res) => {
  res.json(await inventoryService.listLowStock(parseInput(lowStockQuerySchema, req.query)))
}

export const getSkus: RequestHandler = async (req, res) => {
  res.json(await inventoryService.listSkus(parseInput(skuListQuerySchema, req.query)))
}
