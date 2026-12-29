import type { ReturnStatus } from '@/features/orders/index.ts'
import { apiRequest, type Paged } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.7, phần "Đổi trả"
export interface AdminReturn {
  id: string
  status: ReturnStatus
  reason: string
  note: string | null
  refundAmount: number
  createdAt: string
  orderCode: string
  customer: { email: string; fullName: string }
  items: { skuId: string; quantity: number; name: string }[]
  nextStatuses: ReturnStatus[]
  /** Có với đơn COD và chỉ khi người xem được ghi nhận hoàn tiền */
  bankAccount: { bank: string; number: string; holder: string } | null
}

export interface AdminReturnFilters {
  /** Rỗng là không lọc */
  status: string
  page: number
}

export function fetchAdminReturns(
  { status, page }: AdminReturnFilters,
  signal?: AbortSignal,
): Promise<Paged<AdminReturn>> {
  const params = new URLSearchParams({ page: String(page), limit: '20' })
  if (status !== '') params.set('status', status)
  return apiRequest(`/admin/returns?${params}`, { signal })
}

export interface ReturnChange {
  id: string
  to: ReturnStatus
  note?: string
  /** Nhận hàng: false khi hàng hỏng, không nhập lại kho */
  restock?: boolean
}

export function moveReturn({ id, ...body }: ReturnChange): Promise<AdminReturn> {
  return apiRequest(`/admin/returns/${encodeURIComponent(id)}/transitions`, {
    method: 'POST',
    body,
  })
}
