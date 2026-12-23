import { Router } from 'express'
import { deleteFavorite, putFavorite } from '../controllers/favorite.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const favoriteRouter: Router = Router()

favoriteRouter.put('/me/favorites/:slug', authenticate, putFavorite)
favoriteRouter.delete('/me/favorites/:slug', authenticate, deleteFavorite)
