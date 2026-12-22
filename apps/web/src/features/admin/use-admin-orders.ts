import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchAdminOrder,
  fetchAdminOrders,
  transitionOrder,
  type AdminOrderDetail,
  type AdminOrderFilters,
} from './admin-orders-api.ts'
import { ApiError } from '../../shared/api-client.ts'
import type { OrderStatus } from '../orders/index.ts'

// Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts)
const ADMIN_ORDERS_KEY = ['me', 'admin', 'orders'] as const
const orderKey = (code: string) => [...ADMIN_ORDERS_KEY, 'detail', code] as const

export function useAdminOrders(filters: AdminOrderFilters) {
  return useQuery({
    queryKey: [...ADMIN_ORDERS_KEY, 'list', filters],
    queryFn: ({ signal }) => fetchAdminOrders(filters, signal),
    placeholderData: keepPreviousData,
  })
}

export function useAdminOrder(code: string) {
  return useQuery({
    queryKey: orderKey(code),
    queryFn: ({ signal }) => fetchAdminOrder(code, signal),
  })
}

/** 409 nghĩa là đơn đã đổi từ lúc trang tải (FR-ADM-07): dữ liệu trên màn hình không còn đúng. */
export const isStaleOrder = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === 'VERSION_CONFLICT' || error.code === 'INVALID_TRANSITION')

/**
 * Chuyển trạng thái kèm `version` đang thấy. Thành công thì đặt chi tiết mới vào cache; bị 409
 * thì tải lại đơn để nhân viên thấy trạng thái thật trước khi bấm lại.
 */
export function useTransitionOrder(order: AdminOrderDetail) {
  const queryClient = useQueryClient()
  const refreshList = () =>
    queryClient.invalidateQueries({ queryKey: [...ADMIN_ORDERS_KEY, 'list'] })
  return useMutation({
    mutationFn: ({ to, reason }: { to: OrderStatus; reason?: string }) =>
      transitionOrder(order.code, {
        to,
        version: order.version,
        ...(reason !== undefined && { reason }),
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(orderKey(next.code), next)
      void refreshList()
    },
    onError: (error) => {
      if (!isStaleOrder(error)) return
      void queryClient.invalidateQueries({ queryKey: orderKey(order.code) })
      void refreshList()
    },
  })
}
