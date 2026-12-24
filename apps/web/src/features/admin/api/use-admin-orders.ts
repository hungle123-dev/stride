import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { OrderStatus } from '@/features/orders/index.ts'
import { ApiError } from '@/lib/api-client.ts'
import {
  fetchAdminOrder,
  fetchAdminOrders,
  recordRefund,
  transitionOrder,
  type AdminOrderDetail,
  type AdminOrderFilters,
} from './admin-orders-api.ts'
import { refreshInventory } from './inventory-cache.ts'
import { adminProductKeys } from './use-admin-products.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const adminOrderKeys = {
  all: ['me', 'admin', 'orders'] as const,
  lists: () => [...adminOrderKeys.all, 'list'] as const,
  list: (filters: AdminOrderFilters) => [...adminOrderKeys.lists(), filters] as const,
  detail: (code: string) => [...adminOrderKeys.all, 'detail', code] as const,
}

export function useAdminOrders(filters: AdminOrderFilters) {
  return useQuery({
    queryKey: adminOrderKeys.list(filters),
    queryFn: ({ signal }) => fetchAdminOrders(filters, signal),
    placeholderData: keepPreviousData,
  })
}

const NO_FILTERS: AdminOrderFilters = {
  status: '',
  from: '',
  to: '',
  q: '',
  needsRefund: '',
  sort: '',
  page: 1,
}

/** Số đơn khớp bộ lọc. Chỉ cần `meta.total` nên xin đúng một dòng. */
function useOrderCount(filters: Partial<AdminOrderFilters>) {
  const query = { ...NO_FILTERS, ...filters }
  return useQuery({
    queryKey: [...adminOrderKeys.lists(), 'count', filters] as const,
    queryFn: ({ signal }) => fetchAdminOrders(query, signal, 1),
    select: (page) => page.meta.total,
  }).data
}

/** Việc đang chờ nhân viên: số cạnh menu, ở trang tổng quan và trên trang đơn hàng. */
export function useOrderCounts() {
  return {
    pending: useOrderCount({ status: 'PENDING' }),
    refund: useOrderCount({ needsRefund: 'true' }),
  }
}

export function useLatestOrders() {
  return useAdminOrders(NO_FILTERS)
}

export function useAdminOrder(code: string) {
  return useQuery({
    queryKey: adminOrderKeys.detail(code),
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
  const refreshList = () => queryClient.invalidateQueries({ queryKey: adminOrderKeys.lists() })
  return useMutation({
    mutationFn: ({ to, reason }: { to: OrderStatus; reason?: string }) =>
      transitionOrder(order.code, {
        to,
        version: order.version,
        ...(reason !== undefined && { reason }),
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(adminOrderKeys.detail(next.code), next)
      if (next.status === 'CANCELLED') {
        refreshInventory(queryClient)
        void queryClient.invalidateQueries({ queryKey: adminProductKeys.details() })
      }
      void refreshList()
    },
    onError: (error) => {
      if (!isStaleOrder(error)) return
      void queryClient.invalidateQueries({ queryKey: adminOrderKeys.detail(order.code) })
      void refreshList()
    },
  })
}

/**
 * Xác nhận nhiều đơn (FR-ADM-06): đọc từng đơn để lấy `version` rồi chuyển, đơn không được phép
 * hay vừa đổi thì bỏ qua và báo lại mã.
 */
export function useConfirmOrders() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (codes: string[]) => {
      const failed: string[] = []
      for (const code of codes) {
        try {
          const order = await fetchAdminOrder(code)
          if (!order.allowedTransitions.includes('CONFIRMED')) failed.push(code)
          else await transitionOrder(code, { to: 'CONFIRMED', version: order.version })
        } catch {
          failed.push(code)
        }
      }
      return { confirmed: codes.length - failed.length, failed }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminOrderKeys.all }),
  })
}

/** BR-27: ghi nhận đã hoàn; bị từ chối thì tải lại đơn để nhân viên thấy ai đó đã ghi rồi. */
export function useRecordRefund(code: string) {
  const queryClient = useQueryClient()
  const refreshList = () => queryClient.invalidateQueries({ queryKey: adminOrderKeys.lists() })
  return useMutation({
    mutationFn: (paymentId: string) => recordRefund(code, paymentId),
    onSuccess: (next) => {
      queryClient.setQueryData(adminOrderKeys.detail(code), next)
      void refreshList()
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: adminOrderKeys.detail(code) })
      void refreshList()
    },
  })
}
