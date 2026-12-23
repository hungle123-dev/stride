import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '../auth/index.ts'
import { deleteCart, deleteCartItem, fetchCart, setCartItem, type Cart } from './cart-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const cartKeys = {
  all: ['me', 'cart'] as const,
}

/** Giỏ của khách đang đăng nhập; chưa đăng nhập thì không gọi API (header hiện ở mọi trang). */
export function useCart() {
  const { user } = useSession()
  return useQuery({
    queryKey: cartKeys.all,
    queryFn: ({ signal }) => fetchCart(signal),
    enabled: user !== null,
  })
}

/**
 * PUT trả lại cả giỏ nên ghi thẳng vào cache, không tải lại. Xoá thì trả 204, nên tải lại
 * để có tổng mới do server tính (BR-07).
 */
export function useCartMutations() {
  const queryClient = useQueryClient()
  const refetch = () => queryClient.invalidateQueries({ queryKey: cartKeys.all })
  return {
    setQuantity: useMutation({
      mutationFn: ({ skuId, quantity }: { skuId: string; quantity: number }) =>
        setCartItem(skuId, quantity),
      onSuccess: (cart: Cart) => queryClient.setQueryData(cartKeys.all, cart),
      // Bị từ chối (thường vì tồn kho vừa đổi): tải lại để thấy số còn đặt được mới
      onError: refetch,
    }),
    remove: useMutation({ mutationFn: deleteCartItem, onSuccess: refetch }),
    clear: useMutation({ mutationFn: deleteCart, onSuccess: refetch }),
  }
}
