import { Router } from 'express'
import {
  addressRouter,
  authRouter,
  meRouter,
  requireStaff,
  requireStaffTwoFactor,
  userAdminRouter,
} from './modules/account/index.ts'
import { auditAdminRouter } from './modules/audit/index.ts'
import { cartRouter } from './modules/cart/index.ts'
import { catalogAdminRouter, catalogRouter, productRouter } from './modules/catalog/index.ts'
import { dashboardAdminRouter } from './modules/dashboard/index.ts'
import { favoriteRouter } from './modules/favorite/index.ts'
import { orderAdminRouter, orderRouter } from './modules/order/index.ts'
import { reviewAdminRouter, reviewRouter } from './modules/review/index.ts'
import { authenticate } from './shared/http/authenticate.ts'

/** Mọi endpoint nghiệp vụ, gắn dưới /api/v1 (docs/05-api.md). */
export const apiRouter: Router = Router()

// Chặn cả nhánh /admin trước mọi route của module: không route nào quên được kiểm tra quyền, và
// path không tồn tại cũng 401/403 chứ không 404, nên người ngoài không dò được route nào có thật.
// Quyền cụ thể của từng việc khai ở từng route (requirePermission).
apiRouter.use('/admin', authenticate, requireStaff, requireStaffTwoFactor)
apiRouter.use(auditAdminRouter)
apiRouter.use(catalogAdminRouter)
apiRouter.use(dashboardAdminRouter)
apiRouter.use(orderAdminRouter)
apiRouter.use(reviewAdminRouter)
apiRouter.use(userAdminRouter)

apiRouter.use(authRouter)
apiRouter.use(catalogRouter)
apiRouter.use(meRouter)
apiRouter.use(addressRouter)
apiRouter.use(cartRouter)
apiRouter.use(favoriteRouter)
apiRouter.use(orderRouter)
apiRouter.use(productRouter)
apiRouter.use(reviewRouter)
