import type { RequestHandler } from 'express'
import * as catalogService from '../services/catalog.service.ts'
import * as dropService from '../services/drop.service.ts'

export const getCategories: RequestHandler = async (_req, res) => {
  res.json({ data: await catalogService.listCategories() })
}

export const getSports: RequestHandler = async (_req, res) => {
  res.json({ data: await catalogService.listSports() })
}

export const getDrops: RequestHandler = async (_req, res) => {
  res.json(await dropService.listUpcomingDrops(new Date()))
}
