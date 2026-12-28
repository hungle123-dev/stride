import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cartKeys } from '@/features/cart/index.ts'
import { productKeys } from '@/features/catalog/index.ts'
import { retryTransient } from '@/lib/api-client.ts'
import {
  cancelOrder,
  fetchOrder,
  fetchOrders,
  placeOrder,
  retryPayment,
  type OrderDetail,
  type OrderWithPaymentUrl,
  type PlaceOrderInput,
} from './orders-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const orderKeys = {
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

/** `refetchInterval`: hỏi lại định kỳ, như trang quay về từ VNPay chờ kết quả (BR-15). */
export function useOrder(
  code: string,
  refetchInterval: (order: OrderDetail | undefined) => number | false = () => false,
) {
  return useQuery({
    queryKey: orderKeys.detail(code),
    queryFn: ({ signal }) => fetchOrder(code, signal),
    refetchInterval: (query) => refetchInterval(query.state.data),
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
    // Mất phản hồi thì tự gửi lại: cùng key nên server trả lại đúng đơn đã tạo (FR-ORD-04)
    retry: retryTransient,
    onSuccess: (order: OrderWithPaymentUrl) => {
      const { paymentUrl: _url, ...detail } = order
      queryClient.setQueryData(orderKeys.detail(order.code), detail)
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: productKeys.all })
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
      // Hàng trả về kho: dòng giỏ đang báo thiếu có thể mua lại được
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: productKeys.all })
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
    },
    onError: () => queryClient.invalidateQueries({ queryKey: orderKeys.detail(code) }),
  })
}

/** Thanh toán lại (FR-PAY-05). Bị từ chối thì tải lại đơn để khách thấy vì sao. */
export function useRetryPayment(code: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => retryPayment(code),
    onError: () => queryClient.invalidateQueries({ queryKey: orderKeys.detail(code) }),
  })
}
