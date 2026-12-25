import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as alertService from '../services/stock-alert.service.ts'
import { stockAlertSchema } from './stock-alert.schema.ts'

export const postStockAlert: RequestHandler = async (req, res) => {
  const { skuId } = parseInput(stockAlertSchema, req.body)
  await alertService.subscribeStockAlert(authOf(req).userId, skuId)
  res.status(204).end()
}
