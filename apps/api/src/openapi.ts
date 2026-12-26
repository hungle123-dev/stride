// Tài liệu API gộp từ mọi module, cùng chỗ lắp ráp với routes.ts và app.ts
import { accountDocs } from './modules/account/index.ts'
import { auditDocs } from './modules/audit/index.ts'
import { cartDocs } from './modules/cart/index.ts'
import { catalogDocs } from './modules/catalog/index.ts'
import { dashboardDocs } from './modules/dashboard/index.ts'
import { favoriteDocs } from './modules/favorite/index.ts'
import { healthDocs, healthRouter } from './modules/health/index.ts'
import { orderDocs, paymentRouter } from './modules/order/index.ts'
import { reviewDocs } from './modules/review/index.ts'
import { apiRouter } from './routes.ts'
import { buildOpenApi, listRoutes, type RouteDocs } from './shared/http/openapi.ts'

export const routeDocs: RouteDocs = {
  ...accountDocs,
  ...auditDocs,
  ...cartDocs,
  ...catalogDocs,
  ...dashboardDocs,
  ...favoriteDocs,
  ...healthDocs,
  ...orderDocs,
  ...reviewDocs,
}

export const routeGroups = [
  { server: '/', routes: listRoutes(healthRouter) },
  { server: '/api/v1', routes: [...listRoutes(paymentRouter), ...listRoutes(apiRouter)] },
]

export const openApiDocument = () => buildOpenApi(routeGroups, routeDocs)
