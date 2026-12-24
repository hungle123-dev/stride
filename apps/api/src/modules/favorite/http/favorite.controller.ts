import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as favoriteService from '../services/favorite.service.ts'
import { favoriteListQuerySchema, favoriteParamsSchema } from './favorite.schema.ts'

export const getFavorites: RequestHandler = async (req, res) => {
  const query = parseInput(favoriteListQuerySchema, req.query)
  res.json(await favoriteService.listFavorites(authOf(req).userId, query, new Date()))
}

export const getFavoriteSlugs: RequestHandler = async (req, res) => {
  res.json({ data: await favoriteService.listFavoriteSlugs(authOf(req).userId) })
}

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
