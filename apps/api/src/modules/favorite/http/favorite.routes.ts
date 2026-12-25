import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import {
  deleteFavorite,
  getFavorites,
  getFavoriteSlugs,
  putFavorite,
} from './favorite.controller.ts'
import { postStockAlert } from './stock-alert.controller.ts'

export const favoriteRouter: Router = Router()

favoriteRouter.get('/me/favorites', authenticate, getFavorites)
favoriteRouter.get('/me/favorites/slugs', authenticate, getFavoriteSlugs)
favoriteRouter.put('/me/favorites/:slug', authenticate, putFavorite)
favoriteRouter.delete('/me/favorites/:slug', authenticate, deleteFavorite)
favoriteRouter.post('/me/stock-alerts', authenticate, postStockAlert)
