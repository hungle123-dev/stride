import { Router } from 'express'
import { getFacets, getPairings, getProduct, getProducts } from './product.controller.ts'

export const productRouter: Router = Router()

productRouter.get('/products', getProducts)
// facets và pairings phải khai báo trước /products/:slug, nếu không bị hiểu là slug
productRouter.get('/products/facets', getFacets)
productRouter.get('/products/pairings', getPairings)
productRouter.get('/products/:slug', getProduct)
