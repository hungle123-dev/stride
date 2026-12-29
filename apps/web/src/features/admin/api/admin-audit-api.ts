import { apiRequest, type Paged } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Nhật ký thao tác"
export interface AuditLog {
  id: string
  /** `<đối tượng>.<việc>`, ví dụ `product.update` */
  action: string
  targetId: string
  targetLabel: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  createdAt: string
  actor: { fullName: string; email: string }
}

/** Bộ lọc trên URL; chuỗi rỗng là không lọc. */
export interface AuditFilters {
  target: string
  actor: string
  q: string
  page: number
}

export function fetchAuditLogs(
  { page, ...filters }: AuditFilters,
  signal?: AbortSignal,
): Promise<Paged<AuditLog>> {
  const params = new URLSearchParams({ page: String(page) })
  for (const [key, value] of Object.entries(filters)) if (value !== '') params.set(key, value)
  return apiRequest(`/admin/audit-logs?${params}`, { signal })
}
