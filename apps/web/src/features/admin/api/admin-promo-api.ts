import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest, type Paged } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Mã giảm giá"
export interface PromoCode {
  id: string
  version: number
  code: string
  percent: number
  maxUses: number
  usedCount: number
  /** null: không giới hạn */
  perUserLimit: number | null
  expiresAt: string
  isActive: boolean
}

export type PromoInput = Pick<
  PromoCode,
  'code' | 'percent' | 'maxUses' | 'perUserLimit' | 'expiresAt'
>

const keys = { all: ['me', 'admin', 'promo-codes'] as const }

export function usePromoCodes(page: number) {
  return useQuery({
    queryKey: [...keys.all, page],
    queryFn: ({ signal }) =>
      apiRequest<Paged<PromoCode>>(`/admin/promo-codes?page=${page}&limit=20`, { signal }),
  })
}

export function usePromoMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.all })
  return {
    create: useMutation({
      mutationFn: (input: PromoInput) =>
        apiRequest<PromoCode>('/admin/promo-codes', { method: 'POST', body: input }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...input }: Partial<PromoInput> & { id: string; version: number }) =>
        apiRequest<PromoCode>(`/admin/promo-codes/${id}`, { method: 'PATCH', body: input }),
      onSuccess: refresh,
    }),
    setActive: useMutation({
      mutationFn: ({ id, ...body }: { id: string; version: number; isActive: boolean }) =>
        apiRequest<PromoCode>(`/admin/promo-codes/${id}`, { method: 'PATCH', body }),
      onSuccess: refresh,
    }),
  }
}
