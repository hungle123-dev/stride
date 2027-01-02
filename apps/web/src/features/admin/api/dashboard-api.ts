import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client.ts'

// Định dạng ở docs/05-api.md mục 4.6, phần "Tổng quan"
interface Compared {
  total: number
  previous: number
  changePercent: number | null
}

interface DashboardDay {
  date: string
  revenue: number
  orders: number
  previousRevenue: number
  placed: number
  previousPlaced: number
  previousOrders: number
}

export interface Dashboard {
  days: number
  from: string
  to: string
  revenue: Compared
  placedOrders: Compared
  deliveredOrders: Compared
  series: DashboardDay[]
  queue: {
    pendingOrders: number
    needsRefund: number
    underReview: number
    openReturns: number
    outOfStock: number
    lowStock: number
    newReviews: number
  }
  bestSellers: {
    productId: string
    name: string
    category: string
    image: { url: string; alt: string } | null
    quantity: number
  }[]
}

export function useDashboard(days: number) {
  return useQuery({
    queryKey: ['me', 'admin', 'dashboard', days],
    queryFn: ({ signal }) => apiRequest<Dashboard>(`/admin/dashboard?days=${days}`, { signal }),
    refetchOnMount: 'always',
    placeholderData: keepPreviousData,
  })
}
