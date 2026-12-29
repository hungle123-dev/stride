import { Router } from 'express'
import { cacheCatalogByPath } from '../../../shared/http/catalog-cache.ts'
import { getCategories, getDrops, getSports } from './catalog.controller.ts'

export const catalogRouter: Router = Router()

catalogRouter.get('/categories', cacheCatalogByPath, getCategories)
catalogRouter.get('/sports', cacheCatalogByPath, getSports)
// Không qua cache phản hồi: `now` phải là giờ lúc trả; danh sách đợt nhớ 1 giây ở service
catalogRouter.get('/drops', getDrops)
