import { Router } from 'express'
import { getLowStock, getSkus, putSkuStock } from './inventory.controller.ts'
import {
  getAdminProduct,
  getAdminProducts,
  patchAdminColorway,
  patchAdminProduct,
  postAdminColorway,
  postAdminProduct,
  postAdminSku,
} from './product-admin.controller.ts'

/** Route quản trị sản phẩm và tồn kho (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const catalogAdminRouter: Router = Router()

catalogAdminRouter.get('/admin/products', getAdminProducts)
catalogAdminRouter.post('/admin/products', postAdminProduct)
catalogAdminRouter.get('/admin/products/:id', getAdminProduct)
catalogAdminRouter.patch('/admin/products/:id', patchAdminProduct)
catalogAdminRouter.post('/admin/products/:id/colorways', postAdminColorway)
catalogAdminRouter.patch('/admin/colorways/:id', patchAdminColorway)
catalogAdminRouter.post('/admin/colorways/:id/skus', postAdminSku)
catalogAdminRouter.get('/admin/skus', getSkus)
catalogAdminRouter.put('/admin/skus/:id/stock', putSkuStock)
catalogAdminRouter.get('/admin/skus/low-stock', getLowStock)
