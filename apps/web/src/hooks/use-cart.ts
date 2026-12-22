import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clearCart, fetchCart, removeCartItem, setCartItem, type Cart } from '../api/cart.ts'
import { useSession } from './use-session.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const CART_KEY = ['me', 'cart'] as const

/** Giỏ của khách đang đăng nhập; chưa đăng nhập thì không gọi API. */
export function useCart() {
  const { user } = useSession()
  return useQuery({
    queryKey: CART_KEY,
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
  const refetch = () => queryClient.invalidateQueries({ queryKey: CART_KEY })
  return {
    setQuantity: useMutation({
      mutationFn: ({ skuId, quantity }: { skuId: string; quantity: number }) =>
        setCartItem(skuId, quantity),
      onSuccess: (cart: Cart) => queryClient.setQueryData(CART_KEY, cart),
      // Bị từ chối (thường vì tồn kho vừa đổi): tải lại để thấy số còn đặt được mới
      onError: refetch,
    }),
    remove: useMutation({ mutationFn: removeCartItem, onSuccess: refetch }),
    clear: useMutation({ mutationFn: clearCart, onSuccess: refetch }),
  }
}
