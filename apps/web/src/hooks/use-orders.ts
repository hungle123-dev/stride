import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchOrder, placeOrder, type OrderDetail, type PlaceOrderInput } from '../api/orders.ts'
import { CART_KEY } from './use-cart.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const ORDERS_KEY = ['me', 'orders'] as const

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
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY, exact: true })
    },
  })
}
