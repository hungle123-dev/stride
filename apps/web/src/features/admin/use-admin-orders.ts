import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchAdminOrders, type AdminOrderFilters } from './admin-orders-api.ts'

// Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts)
const ADMIN_ORDERS_KEY = ['me', 'admin', 'orders'] as const

export function useAdminOrders(filters: AdminOrderFilters) {
  return useQuery({
    queryKey: [...ADMIN_ORDERS_KEY, 'list', filters],
    queryFn: ({ signal }) => fetchAdminOrders(filters, signal),
    placeholderData: keepPreviousData,
  })
}
