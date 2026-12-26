import type { RouteDocs } from '../../../shared/http/openapi.ts'
import { createDropSchema, dropIdSchema, updateDropSchema } from './drop-admin.schema.ts'
import { setStockSchema, skuIdParamsSchema, skuListQuerySchema } from './inventory.schema.ts'
import {
  adminProductListQuerySchema,
  colorwayIdParamsSchema,
  createColorwaySchema,
  createProductSchema,
  createSkuSchema,
  productIdParamsSchema,
  updateColorwaySchema,
  updateProductSchema,
  updateSkuSchema,
} from './product-admin.schema.ts'
import {
  productFacetsQuerySchema,
  productListQuerySchema,
  productPairingsQuerySchema,
  productSlugParamsSchema,
} from './product.schema.ts'
import {
  createCategorySchema,
  createSportSchema,
  taxonomyIdParamsSchema,
  updateCategorySchema,
  updateSportSchema,
} from './taxonomy-admin.schema.ts'
import { imageUploadSchema } from './upload.schema.ts'

export const catalogDocs: RouteDocs = {
  'get /categories': {},
  'get /sports': {},
  'get /drops': {},
  'get /products': { query: productListQuerySchema },
  'get /products/facets': { query: productFacetsQuerySchema },
  'get /products/pairings': { query: productPairingsQuerySchema },
  'get /products/:slug': { params: productSlugParamsSchema },
  'get /admin/drops': {},
  'post /admin/drops': { body: createDropSchema },
  'patch /admin/drops/:id': { params: dropIdSchema, body: updateDropSchema },
  'delete /admin/drops/:id': { params: dropIdSchema },
  'get /admin/products': { query: adminProductListQuerySchema },
  'post /admin/products': { body: createProductSchema },
  'get /admin/products/:id': { params: productIdParamsSchema },
  'patch /admin/products/:id': { params: productIdParamsSchema, body: updateProductSchema },
  'post /admin/products/:id/colorways': {
    params: productIdParamsSchema,
    body: createColorwaySchema,
  },
  'patch /admin/colorways/:id': { params: colorwayIdParamsSchema, body: updateColorwaySchema },
  'post /admin/colorways/:id/skus': { params: colorwayIdParamsSchema, body: createSkuSchema },
  'get /admin/skus': { query: skuListQuerySchema },
  'patch /admin/skus/:id': { params: skuIdParamsSchema, body: updateSkuSchema },
  'put /admin/skus/:id/stock': { params: skuIdParamsSchema, body: setStockSchema },
  'get /admin/categories': {},
  'post /admin/categories': { body: createCategorySchema },
  'patch /admin/categories/:id': { params: taxonomyIdParamsSchema, body: updateCategorySchema },
  'get /admin/sports': {},
  'post /admin/sports': { body: createSportSchema },
  'patch /admin/sports/:id': { params: taxonomyIdParamsSchema, body: updateSportSchema },
  'get /admin/uploads': {},
  'post /admin/uploads': { body: imageUploadSchema },
}
