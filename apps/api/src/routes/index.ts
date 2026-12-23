import { Router } from 'express'
import { addressRouter } from './address.routes.ts'
import { adminRouter } from './admin.routes.ts'
import { authRouter } from './auth.routes.ts'
import { cartRouter } from './cart.routes.ts'
import { catalogRouter } from './catalog.routes.ts'
import { favoriteRouter } from './favorite.routes.ts'
import { meRouter } from './me.routes.ts'
import { orderRouter } from './order.routes.ts'
import { paymentRouter } from './payment.routes.ts'
import { productRouter } from './product.routes.ts'
import { reviewRouter } from './review.routes.ts'

/** Mọi endpoint nghiệp vụ, gắn dưới /api/v1 (docs/05-api.md). */
export const apiRouter: Router = Router()

apiRouter.use(adminRouter)
apiRouter.use(authRouter)
apiRouter.use(catalogRouter)
apiRouter.use(meRouter)
apiRouter.use(addressRouter)
apiRouter.use(cartRouter)
apiRouter.use(favoriteRouter)
apiRouter.use(orderRouter)
apiRouter.use(paymentRouter)
apiRouter.use(productRouter)
apiRouter.use(reviewRouter)
