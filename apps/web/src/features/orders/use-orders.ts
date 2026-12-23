import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cartKeys } from '../cart/index.ts'
import {
  cancelOrder,
  fetchOrder,
  fetchOrders,
  placeOrder,
  type OrderDetail,
  type PlaceOrderInput,
} from './orders-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const orderKeys = {
  all: ['me', 'orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (page: number) => [...orderKeys.lists(), page] as const,
  detail: (code: string) => [...orderKeys.all, 'detail', code] as const,
}

export function useOrders(page: number) {
  return useQuery({
    queryKey: orderKeys.list(page),
    queryFn: ({ signal }) => fetchOrders(page, signal),
  })
}

export function useOrder(code: string) {
  return useQuery({
    queryKey: orderKeys.detail(code),
    queryFn: ({ signal }) => fetchOrder(code, signal),
  })
}

/**
 * Đặt xong thì ghi sẵn đơn vào cache cho trang thành công, và tải lại giỏ (server đã xoá các
 * dòng đã đặt, FR-ORD-05). Không chờ tải lại xong, để trang chuyển ngay.
 */
export function usePlaceOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: PlaceOrderInput; idempotencyKey: string }) =>
      placeOrder(input, idempotencyKey),
    onSuccess: (order: OrderDetail) => {
      queryClient.setQueryData(orderKeys.detail(order.code), order)
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
    },
  })
}

/**
 * Huỷ xong thì ghi đơn mới vào cache và tải lại danh sách. Bị từ chối (đơn vừa được xác nhận)
 * thì tải lại đơn để khách thấy trạng thái thật.
 */
export function useCancelOrder(code: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) => cancelOrder(code, reason),
    onSuccess: (order: OrderDetail) => {
      queryClient.setQueryData(orderKeys.detail(code), order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
    },
    onError: () => queryClient.invalidateQueries({ queryKey: orderKeys.detail(code) }),
  })
}
