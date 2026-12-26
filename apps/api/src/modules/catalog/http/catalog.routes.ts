import { Router } from 'express'
import { cacheCatalog } from '../../../shared/http/catalog-cache.ts'
import { getCategories, getSports } from './catalog.controller.ts'

export const catalogRouter: Router = Router()

catalogRouter.get('/categories', cacheCatalog, getCategories)
catalogRouter.get('/sports', cacheCatalog, getSports)
