import type { RequestHandler } from 'express'
import { getCategoryTree, listSports } from '../services/catalog.service.ts'

export const getCategories: RequestHandler = async (_req, res) => {
  res.json({ data: await getCategoryTree() })
}

export const getSports: RequestHandler = async (_req, res) => {
  res.json({ data: await listSports() })
}
