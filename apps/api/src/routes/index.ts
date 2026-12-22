import { Router } from 'express'
import { catalogRouter } from './catalog.routes.ts'
import { productRouter } from './product.routes.ts'

/** Mọi endpoint nghiệp vụ, gắn dưới /api/v1 (docs/05-api.md). */
export const apiRouter: Router = Router()

apiRouter.use(catalogRouter)
apiRouter.use(productRouter)
