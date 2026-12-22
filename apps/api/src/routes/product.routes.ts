import { Router } from 'express'
import { getProduct, getProducts } from '../controllers/product.controller.ts'

export const productRouter: Router = Router()

productRouter.get('/products', getProducts)
// Route cố định như /products/facets (CAT-07) phải khai báo trước dòng này
productRouter.get('/products/:slug', getProduct)
