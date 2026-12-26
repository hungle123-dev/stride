import type { RouteDocs } from '../../../shared/http/openapi.ts'
import { auditLogListQuerySchema } from './audit.schema.ts'

export const auditDocs: RouteDocs = {
  'get /admin/audit-logs': { query: auditLogListQuerySchema },
}
