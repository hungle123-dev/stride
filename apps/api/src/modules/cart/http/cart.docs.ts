import type { RouteDocs } from '../../../shared/http/openapi.ts'
import {
  cartSkuParamsSchema,
  mergeCartSchema,
  previewCartSchema,
  setCartItemSchema,
} from './cart.schema.ts'

export const cartDocs: RouteDocs = {
  'get /cart': {},
  'post /cart/preview': { body: previewCartSchema },
  'delete /cart': {},
  'put /cart/items/:skuId': { params: cartSkuParamsSchema, body: setCartItemSchema },
  'post /cart/merge': { body: mergeCartSchema },
  'delete /cart/items/:skuId': { params: cartSkuParamsSchema },
}
