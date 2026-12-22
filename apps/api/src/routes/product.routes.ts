import { Router } from 'express'
import { getProducts } from '../controllers/product.controller.ts'

export const productRouter: Router = Router()

productRouter.get('/products', getProducts)
