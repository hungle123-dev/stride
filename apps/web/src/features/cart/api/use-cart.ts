import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/features/auth/index.ts'
import { clearGuestCart, readGuestCart } from '@/features/cart/stores/guest-cart.ts'
import {
  deleteCart,
  deleteCartItem,
  fetchCart,
  mergeCart,
  setCartItem,
  type Cart,
} from './cart-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const cartKeys = {
  all: ['me', 'cart'] as const,
}

/** Giỏ của khách đang đăng nhập; chưa đăng nhập thì không gọi API (header hiện ở mọi trang). */
export function useCart() {
  const { user } = useSession()
  return useQuery({
    queryKey: cartKeys.all,
    queryFn: ({ signal }) => loadCart(signal),
    enabled: user !== null,
  })
}

/**
 * Lần tải giỏ đầu tiên sau khi đăng nhập gộp luôn giỏ tạm (WEB-12): header có mặt ở mọi trang
 * nên việc gộp luôn xảy ra, và TanStack Query chỉ chạy một lần tải cho một khoá. Gộp không
 * nhận `signal`: huỷ giữa chừng thì server có thể đã gộp mà giỏ tạm còn, lần sau cộng hai lần.
 * Gộp lỗi thì giỏ tạm vẫn còn để lần tải sau gộp lại.
 */
async function loadCart(signal: AbortSignal): Promise<Cart> {
  const guest = readGuestCart()
  if (guest.length === 0) return fetchCart(signal)
  const merged = await mergeCart(guest)
  clearGuestCart()
  return merged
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
