import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchAdminUsers,
  patchAdminUser,
  type AdminUserFilters,
  type AdminUserPatch,
} from './admin-users-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const adminUserKeys = ['me', 'admin', 'users'] as const

export function useAdminUsers(filters: AdminUserFilters) {
  return useQuery({
    queryKey: [...adminUserKeys, filters] as const,
    queryFn: ({ signal }) => fetchAdminUsers(filters, signal),
  })
}

export function useChangeUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AdminUserPatch }) => patchAdminUser(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminUserKeys }),
  })
}
