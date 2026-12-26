import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import { invalidatesCatalog } from '../../../shared/http/catalog-cache.ts'
import {
  deleteAdminDrop,
  getAdminDrops,
  patchAdminDrop,
  postAdminDrop,
} from './drop-admin.controller.ts'
import { getSkus, putSkuStock } from './inventory.controller.ts'
import {
  getAdminProduct,
  getAdminProducts,
  patchAdminColorway,
  patchAdminProduct,
  patchAdminSku,
  postAdminColorway,
  postAdminProduct,
  postAdminSku,
} from './product-admin.controller.ts'
import {
  getAdminCategories,
  getAdminSports,
  patchAdminCategory,
  patchAdminSport,
  postAdminCategory,
  postAdminSport,
} from './taxonomy-admin.controller.ts'
import { getUploadStatus, postImageUpload } from './upload.controller.ts'

const manageCatalog = [requirePermission('catalog:manage'), invalidatesCatalog]
const viewStock = requirePermission('stock:view')
const editStock = [requirePermission('stock:edit'), invalidatesCatalog]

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
catalogAdminRouter.patch('/admin/skus/:id', manageCatalog, patchAdminSku)
catalogAdminRouter.put('/admin/skus/:id/stock', editStock, putSkuStock)
catalogAdminRouter.get('/admin/categories', manageCatalog, getAdminCategories)
catalogAdminRouter.post('/admin/categories', manageCatalog, postAdminCategory)
catalogAdminRouter.patch('/admin/categories/:id', manageCatalog, patchAdminCategory)
catalogAdminRouter.get('/admin/sports', manageCatalog, getAdminSports)
catalogAdminRouter.post('/admin/sports', manageCatalog, postAdminSport)
catalogAdminRouter.patch('/admin/sports/:id', manageCatalog, patchAdminSport)
catalogAdminRouter.get('/admin/drops', manageCatalog, getAdminDrops)
catalogAdminRouter.post('/admin/drops', manageCatalog, postAdminDrop)
catalogAdminRouter.patch('/admin/drops/:id', manageCatalog, patchAdminDrop)
catalogAdminRouter.delete('/admin/drops/:id', manageCatalog, deleteAdminDrop)
catalogAdminRouter.get('/admin/uploads', manageCatalog, getUploadStatus)
catalogAdminRouter.post('/admin/uploads', manageCatalog, postImageUpload)
