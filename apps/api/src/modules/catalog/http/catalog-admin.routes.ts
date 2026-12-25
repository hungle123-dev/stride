import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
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

const manageCatalog = requirePermission('catalog:manage')
const viewStock = requirePermission('stock:view')
const editStock = requirePermission('stock:edit')

/** Route quản trị sản phẩm và tồn kho (05-api mục 4.6); quyền đã chặn ở routes.ts. */
export const catalogAdminRouter: Router = Router()

catalogAdminRouter.get('/admin/products', manageCatalog, getAdminProducts)
catalogAdminRouter.post('/admin/products', manageCatalog, postAdminProduct)
catalogAdminRouter.get('/admin/products/:id', manageCatalog, getAdminProduct)
catalogAdminRouter.patch('/admin/products/:id', manageCatalog, patchAdminProduct)
catalogAdminRouter.post('/admin/products/:id/colorways', manageCatalog, postAdminColorway)
catalogAdminRouter.patch('/admin/colorways/:id', manageCatalog, patchAdminColorway)
catalogAdminRouter.post('/admin/colorways/:id/skus', manageCatalog, postAdminSku)
catalogAdminRouter.get('/admin/skus', viewStock, getSkus)
catalogAdminRouter.put('/admin/skus/:id/stock', editStock, putSkuStock)
catalogAdminRouter.get('/admin/skus/low-stock', viewStock, getLowStock)
