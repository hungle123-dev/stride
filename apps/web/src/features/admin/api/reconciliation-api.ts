import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Đối soát"
export interface Mismatch {
  kind:
    | 'PAID_WITHOUT_CHARGE'
    | 'OVER_REFUNDED'
    | 'STATUS'
    | 'AMOUNT'
    | 'REFUND_NOT_RECORDED'
    | 'UNREADABLE'
  orderCode: string
  paymentId: string | null
}

export interface Reconciliation {
  day: string
  /** Số giao dịch đã so với VNPay */
  checked: number
  /** false: chưa hỏi được VNPay hết các giao dịch của ngày */
  gatewayChecked: boolean
  mismatches: Mismatch[]
}

export function useReconciliations() {
  return useQuery({
    // Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts)
    queryKey: ['me', 'admin', 'reconciliations'] as const,
    queryFn: ({ signal }) =>
      apiRequest<{ data: Reconciliation[] }>('/admin/payment-reconciliations', { signal }),
  })
}
