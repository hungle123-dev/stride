import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelOrder,
  fetchOrder,
  fetchOrders,
  placeOrder,
  type OrderDetail,
  type PlaceOrderInput,
} from './orders-api.ts'
import { CART_KEY } from '../cart/index.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). Chi tiết: [...ORDERS_KEY, code]. */
export const ORDERS_KEY = ['me', 'orders'] as const
/** Các trang của "Đơn của tôi": [...ORDER_LIST_KEY, page]. */
export const ORDER_LIST_KEY = [...ORDERS_KEY, 'list'] as const

export function useOrders(page: number) {
  return useQuery({
    queryKey: [...ORDER_LIST_KEY, page],
    queryFn: ({ signal }) => fetchOrders(page, signal),
  })
}

export function useOrder(code: string) {
  return useQuery({
    queryKey: [...ORDERS_KEY, code],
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
      queryClient.setQueryData([...ORDERS_KEY, order.code], order)
      void queryClient.invalidateQueries({ queryKey: CART_KEY })
      void queryClient.invalidateQueries({ queryKey: ORDER_LIST_KEY })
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
      queryClient.setQueryData([...ORDERS_KEY, code], order)
      void queryClient.invalidateQueries({ queryKey: ORDER_LIST_KEY })
    },
    onError: () => queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY, code] }),
  })
}
