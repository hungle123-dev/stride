import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần đợt mở bán
export interface AdminDrop {
  id: string
  opensAt: string
  endsAt: string
  colorway: { id: string; name: string; styleCode: string; productName: string }
  stock: number
  orderCount: number
}

export interface DropInput {
  colorwayId: string
  opensAt: string
  endsAt: string
}

const keys = { all: ['me', 'admin', 'drops'] as const }

export function useAdminDrops() {
  return useQuery({
    queryKey: keys.all,
    queryFn: ({ signal }) => apiRequest<{ data: AdminDrop[] }>('/admin/drops', { signal }),
  })
}

export function useDropMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  return {
    create: useMutation({
      mutationFn: (input: DropInput) =>
        apiRequest<AdminDrop>('/admin/drops', { method: 'POST', body: input }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...patch }: Partial<DropInput> & { id: string }) =>
        apiRequest<AdminDrop>(`/admin/drops/${id}`, { method: 'PATCH', body: patch }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => apiRequest(`/admin/drops/${id}`, { method: 'DELETE' }),
      onSettled: refresh,
    }),
  }
}
