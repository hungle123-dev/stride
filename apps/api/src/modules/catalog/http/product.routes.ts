import { Router } from 'express'
import { cacheCatalog, cacheCatalogByPath } from '../../../shared/http/catalog-cache.ts'
import { getFacets, getPairings, getProduct, getProducts } from './product.controller.ts'

export const productRouter: Router = Router()

productRouter.get('/products', cacheCatalog, getProducts)
// facets và pairings phải khai báo trước /products/:slug, nếu không bị hiểu là slug
productRouter.get('/products/facets', cacheCatalog, getFacets)
productRouter.get('/products/pairings', getPairings)
productRouter.get('/products/:slug', cacheCatalogByPath, getProduct)
