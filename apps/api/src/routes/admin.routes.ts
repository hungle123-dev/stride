import { Router } from 'express'
import { authenticate, requireRole } from '../middlewares/authenticate.ts'
import { getLowStock, putSkuStock } from '../controllers/inventory.controller.ts'
import {
  getAdminOrderByCode,
  getAdminOrders,
  postAdminTransition,
} from '../controllers/order-admin.controller.ts'
import {
  getAdminProductById,
  getAdminProducts,
  patchAdminColorway,
  patchAdminProduct,
  postAdminColorway,
  postAdminProduct,
  postAdminSku,
} from '../controllers/product-admin.controller.ts'

/** Mọi route quản trị (05-api mục 4.6). */
export const adminRouter: Router = Router()

// Chặn cả nhánh /admin trước mọi route con: không route nào quên được kiểm tra quyền, và path
// không tồn tại cũng 401/403 chứ không 404, nên người ngoài không dò được route nào có thật.
adminRouter.use('/admin', authenticate, requireRole('ADMIN'))

adminRouter.get('/admin/products', getAdminProducts)
adminRouter.post('/admin/products', postAdminProduct)
adminRouter.get('/admin/products/:id', getAdminProductById)
adminRouter.patch('/admin/products/:id', patchAdminProduct)
adminRouter.post('/admin/products/:id/colorways', postAdminColorway)
adminRouter.patch('/admin/colorways/:id', patchAdminColorway)
adminRouter.post('/admin/colorways/:id/skus', postAdminSku)
adminRouter.put('/admin/skus/:id/stock', putSkuStock)
adminRouter.get('/admin/skus/low-stock', getLowStock)
adminRouter.get('/admin/orders', getAdminOrders)
adminRouter.get('/admin/orders/:code', getAdminOrderByCode)
adminRouter.post('/admin/orders/:code/transitions', postAdminTransition)
