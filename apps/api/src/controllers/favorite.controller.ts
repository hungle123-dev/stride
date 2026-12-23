import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import * as favoriteService from '../services/favorite.service.ts'
import { parseInput } from '../utils/validate.ts'
import { favoriteParamsSchema } from '../validators/favorite.schema.ts'

export const putFavorite: RequestHandler = async (req, res) => {
  const { slug } = parseInput(favoriteParamsSchema, req.params)
  await favoriteService.addFavorite(authOf(req).userId, slug)
  res.status(204).end()
}

export const deleteFavorite: RequestHandler = async (req, res) => {
  const { slug } = parseInput(favoriteParamsSchema, req.params)
  await favoriteService.removeFavorite(authOf(req).userId, slug)
  res.status(204).end()
}
