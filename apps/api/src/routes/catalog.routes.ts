import { Router } from 'express'
import { getCategories, getSports } from '../controllers/catalog.controller.ts'

export const catalogRouter: Router = Router()

catalogRouter.get('/categories', getCategories)
catalogRouter.get('/sports', getSports)
