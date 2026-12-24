import type { RequestHandler } from 'express'
import * as catalogService from '../services/catalog.service.ts'

export const getCategories: RequestHandler = async (_req, res) => {
  res.json({ data: await catalogService.listCategories() })
}

export const getSports: RequestHandler = async (_req, res) => {
  res.json({ data: await catalogService.listSports() })
}
