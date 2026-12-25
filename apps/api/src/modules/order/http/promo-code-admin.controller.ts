import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as promoCodeAdminService from '../services/promo-code-admin.service.ts'
import {
  createPromoCodeSchema,
  promoCodeIdParamsSchema,
  promoCodeListQuerySchema,
  updatePromoCodeSchema,
} from './promo-code-admin.schema.ts'

export const getPromoCodes: RequestHandler = async (req, res) => {
  res.json(
    await promoCodeAdminService.listPromoCodes(parseInput(promoCodeListQuerySchema, req.query)),
  )
}

export const postPromoCode: RequestHandler = async (req, res) => {
  const input = parseInput(createPromoCodeSchema, req.body)
  res.status(201).json(await promoCodeAdminService.createPromoCode(input, authOf(req).userId))
}

export const patchPromoCode: RequestHandler = async (req, res) => {
  const { id } = parseInput(promoCodeIdParamsSchema, req.params)
  const input = parseInput(updatePromoCodeSchema, req.body)
  res.json(await promoCodeAdminService.updatePromoCode(id, input, authOf(req).userId))
}
