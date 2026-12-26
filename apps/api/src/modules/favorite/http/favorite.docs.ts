import type { RouteDocs } from '../../../shared/http/openapi.ts'
import { favoriteListQuerySchema, favoriteParamsSchema } from './favorite.schema.ts'
import { stockAlertSchema } from './stock-alert.schema.ts'

export const favoriteDocs: RouteDocs = {
  'get /me/favorites': { query: favoriteListQuerySchema },
  'get /me/favorites/slugs': {},
  'put /me/favorites/:slug': { params: favoriteParamsSchema },
  'delete /me/favorites/:slug': { params: favoriteParamsSchema },
  'post /me/stock-alerts': { body: stockAlertSchema },
}
