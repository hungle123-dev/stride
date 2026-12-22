import type { RequestHandler } from 'express'
import { listLowStock, setStock } from '../services/inventory.service.ts'
import { parseInput } from '../utils/validate.ts'
import {
  lowStockQuerySchema,
  setStockSchema,
  skuIdParamsSchema,
} from '../validators/inventory.schema.ts'

export const putSkuStock: RequestHandler = async (req, res) => {
  const { id } = parseInput(skuIdParamsSchema, req.params)
  res.json(await setStock(id, parseInput(setStockSchema, req.body)))
}

export const getLowStock: RequestHandler = async (req, res) => {
  res.json(await listLowStock(parseInput(lowStockQuerySchema, req.query)))
}
