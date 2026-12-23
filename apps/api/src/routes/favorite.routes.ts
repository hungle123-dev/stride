import { Router } from 'express'
import {
  deleteFavorite,
  getFavorites,
  getFavoriteSlugs,
  putFavorite,
} from '../controllers/favorite.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const favoriteRouter: Router = Router()

favoriteRouter.get('/me/favorites', authenticate, getFavorites)
favoriteRouter.get('/me/favorites/slugs', authenticate, getFavoriteSlugs)
favoriteRouter.put('/me/favorites/:slug', authenticate, putFavorite)
favoriteRouter.delete('/me/favorites/:slug', authenticate, deleteFavorite)
