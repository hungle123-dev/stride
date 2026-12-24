import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useSession } from '@/features/auth/index.ts'
import {
  clearGuestCart,
  readGuestCart,
  setGuestQuantity,
  useGuestLines,
  type GuestLine,
} from '@/features/cart/stores/guest-cart.ts'
import {
  deleteCart,
  deleteCartItem,
  fetchCart,
  previewCart,
  setCartItem,
  type Cart,
} from './cart-api.ts'
import { cartKeys } from './cart-keys.ts'

const EMPTY_CART: Cart = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  canCheckout: false,
}

/** Giỏ của khách đang đăng nhập; chưa đăng nhập thì không gọi API (header hiện ở mọi trang). */
export function useCart() {
  const { user } = useSession()
  return useQuery({
    queryKey: cartKeys.all,
    queryFn: ({ client, signal }) => loadCart(client, signal),
    enabled: user !== null,
  })
}

/** Giỏ để hiện ở trang giỏ và ngăn kéo: chưa đăng nhập thì là giỏ tạm kèm giá của server. */
export function useShownCart() {
  const { user, isPending } = useSession()
  const server = useCart()
  const lines = useGuestLines()
  const guest = useQuery({
    queryKey: [...cartKeys.guest, lines],
    queryFn: ({ signal }) => loadGuestCart(lines, signal),
    enabled: !isPending && user === null,
    // Đổi số lượng không làm cả danh sách nháy về "đang tải"
    placeholderData: keepPreviousData,
  })
  return user === null ? guest : server
}

async function loadGuestCart(lines: GuestLine[], signal: AbortSignal): Promise<Cart> {
  if (lines.length === 0) return EMPTY_CART
  const cart = await previewCart(lines, signal)
  for (const skuId of cart.missing ?? []) setGuestQuantity(skuId, 0)
  return cart
}

/**
 * Lần tải giỏ đầu tiên sau khi đăng nhập gộp luôn giỏ tạm (WEB-12): header có mặt ở mọi trang
 * nên việc gộp luôn xảy ra, và TanStack Query chỉ chạy một lần tải cho một khoá. Gộp không
 * nhận `signal`: huỷ giữa chừng thì server có thể đã gộp mà giỏ tạm còn.
 */
async function loadCart(client: QueryClient, signal: AbortSignal): Promise<Cart> {
  const guest = readGuestCart()
  if (guest.length === 0) return fetchCart(signal)
  // Tải riêng: chỉ khách vừa đăng nhập mà còn giỏ tạm mới cần (ngân sách JS tải ngay)
  const { mergeGuestCart } = await import('./merge-guest-cart.ts')
  return (await mergeGuestCart(client, guest)) ?? fetchCart(signal)
}

/**
 * PUT trả lại cả giỏ nên ghi thẳng vào cache, không tải lại. Xoá thì trả 204, nên tải lại
 * để có tổng mới do server tính (BR-07). Chưa đăng nhập thì chỉ sửa giỏ tạm.
 */
export function useCartMutations() {
  const queryClient = useQueryClient()
  const { user } = useSession()
  const guest = user === null
  const refetch = () => queryClient.invalidateQueries({ queryKey: cartKeys.all })
  return {
    setQuantity: useMutation({
      mutationFn: async ({ skuId, quantity }: { skuId: string; quantity: number }) => {
        if (!guest) return setCartItem(skuId, quantity)
        setGuestQuantity(skuId, quantity)
        return null
      },
      onSuccess: (cart) => cart && queryClient.setQueryData(cartKeys.all, cart),
      // Bị từ chối (thường vì tồn kho vừa đổi): tải lại để thấy số còn đặt được mới
      onError: refetch,
    }),
    remove: useMutation({
      mutationFn: async (skuId: string) =>
        guest ? setGuestQuantity(skuId, 0) : deleteCartItem(skuId),
      onSuccess: refetch,
    }),
    clear: useMutation({
      mutationFn: async () => (guest ? clearGuestCart() : deleteCart()),
      onSuccess: refetch,
    }),
  }
}
