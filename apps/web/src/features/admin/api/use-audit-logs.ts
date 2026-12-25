import { useQuery } from '@tanstack/react-query'
import { fetchAuditLogs, type AuditFilters } from './admin-audit-api.ts'

export function useAuditLogs(filters: AuditFilters) {
  return useQuery({
    // Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts)
    queryKey: ['me', 'admin', 'audit', filters] as const,
    queryFn: ({ signal }) => fetchAuditLogs(filters, signal),
  })
}
