import { apiRequest, type Paged, type SessionUser } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.7, phần "Khách hàng"
export interface AdminUser {
  id: string
  email: string
  fullName: string
  role: SessionUser['role']
  isLocked: boolean
  orderCount: number
  createdAt: string
}

/** Bộ lọc trên URL; chuỗi rỗng là không lọc. */
export interface AdminUserFilters {
  q: string
  role: string
  page: number
}

export type AdminUserPatch = Partial<Pick<AdminUser, 'role' | 'isLocked'>>

export function fetchAdminUsers(
  { page, ...filters }: AdminUserFilters,
  signal?: AbortSignal,
): Promise<Paged<AdminUser>> {
  const params = new URLSearchParams({ page: String(page) })
  for (const [key, value] of Object.entries(filters)) if (value !== '') params.set(key, value)
  return apiRequest(`/admin/users?${params}`, { signal })
}

export function patchAdminUser(id: string, patch: AdminUserPatch): Promise<AdminUser> {
  return apiRequest(`/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch })
}
