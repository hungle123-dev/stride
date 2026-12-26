import type { RouteDocs } from '../../../shared/http/openapi.ts'

export const healthDocs: RouteDocs = {
  'get /healthz': {},
  'get /readyz': {},
}
