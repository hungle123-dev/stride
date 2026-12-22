import { Router } from 'express'
import { getFacets, getProduct, getProducts } from '../controllers/product.controller.ts'

export const productRouter: Router = Router()

productRouter.get('/products', getProducts)
// /products/facets phải khai báo trước /products/:slug, nếu không "facets" bị hiểu là slug
productRouter.get('/products/facets', getFacets)
productRouter.get('/products/:slug', getProduct)
