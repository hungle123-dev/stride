import { Router } from 'express'
import { cacheCatalog } from '../../../shared/http/catalog-cache.ts'
import { getCategories, getDrops, getSports } from './catalog.controller.ts'

export const catalogRouter: Router = Router()

catalogRouter.get('/categories', cacheCatalog, getCategories)
catalogRouter.get('/sports', cacheCatalog, getSports)
// Không cache: trang đếm ngược cần giờ server và tình trạng còn hàng lúc này
catalogRouter.get('/drops', getDrops)
