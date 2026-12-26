import type { RouteDocs } from '../../../shared/http/openapi.ts'
import { dashboardQuerySchema } from './dashboard.schema.ts'
import { exportRangeQuerySchema } from './export.schema.ts'

export const dashboardDocs: RouteDocs = {
  'get /admin/dashboard': { query: dashboardQuerySchema },
  'get /admin/exports/orders.csv': { query: exportRangeQuerySchema },
  'get /admin/exports/revenue.csv': { query: exportRangeQuerySchema },
}
