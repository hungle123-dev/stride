import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useSession } from '@/features/auth/index.ts'
import {
  clearGuestCart,
  readGuestCart,
  setGuestQuantity,
  useGuestLines,
  type GuestLine,
} from '@/features/cart/stores/guest-cart.ts'
import { previewCart, type Cart } from './cart-api.ts'
import { useCart, useCartMutations } from './use-cart.ts'

const EMPTY_CART: Cart = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  canCheckout: false,
}

/** Giỏ để hiện ở trang giỏ: của khách đăng nhập, hoặc giỏ tạm kèm giá do server tính (FR-CART-07). */
export function useShoppingCart() {
  const { user, isPending: sessionPending } = useSession()
  const lines = useGuestLines()
  const member = useCart()
  const guest = useQuery({
    queryKey: ['guest-cart', lines],
    queryFn: ({ signal }) => loadGuestCart(lines, signal),
    enabled: !sessionPending && user === null,
    // Mỗi lần đổi số lượng là một khoá mới: giữ số cũ tới khi có số mới, trang không nháy
    placeholderData: keepPreviousData,
  })
  return user === null ? guest : member
}

/** Sửa giỏ ở trang giỏ: giỏ tạm thì ghi vào trình duyệt, giỏ thật thì gọi API. */
export function useShoppingCartMutations() {
  const { user } = useSession()
  const member = useCartMutations()
  const guest = {
    setQuantity: useMutation({
      mutationFn: async ({ skuId, quantity }: GuestLine) => setGuestQuantity(skuId, quantity),
    }),
    remove: useMutation({ mutationFn: async (skuId: string) => setGuestQuantity(skuId, 0) }),
    clear: useMutation({ mutationFn: async () => clearGuestCart() }),
  }
  return user === null ? guest : member
}

async function loadGuestCart(lines: GuestLine[], signal: AbortSignal): Promise<Cart> {
  if (lines.length === 0) return EMPTY_CART
  const cart = await previewCart(lines, signal)
  dropMissingLines(lines, cart)
  return cart
}

/** SKU đã bị xoá khỏi cửa hàng thì server không trả về: bỏ khỏi giỏ tạm để số trên header khớp. */
function dropMissingLines(asked: GuestLine[], cart: Cart): void {
  const known = new Set(cart.items.map((item) => item.skuId))
  const current = new Set(readGuestCart().map((line) => line.skuId))
  for (const { skuId } of asked) {
    if (!known.has(skuId) && current.has(skuId)) setGuestQuantity(skuId, 0)
  }
}
