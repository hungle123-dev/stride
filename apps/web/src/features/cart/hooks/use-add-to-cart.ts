import { useSession } from '@/features/auth/index.ts'
import { MAX_LINE_QUANTITY } from '@/features/cart/api/cart-api.ts'
import { useCart, useCartMutations } from '@/features/cart/api/use-cart.ts'
import { addToGuestCart } from '@/features/cart/stores/guest-cart.ts'
import { cartErrorMessage, cartFullMessage } from '@/features/cart/utils/cart-errors.ts'
import { toast } from '@/lib/toast.ts'

const LINE_LIMIT = `Giỏ đã có ${MAX_LINE_QUANTITY} sản phẩm size này, mức tối đa cho mỗi size.`
const fail = (text: string) => toast(text, { tone: 'error' })

/**
 * Thêm một sản phẩm vào giỏ (WEB-08). API đặt số lượng chứ không cộng dồn, nên cộng thêm 1 vào số
 * đang có trong giỏ; vì thế phải đợi giỏ tải xong mới cho bấm. Chưa đăng nhập thì thêm vào giỏ
 * tạm của trình duyệt, gộp vào giỏ server khi đăng nhập (WEB-12). Không thêm được thì toast lý do.
 */
export function useAddToCart() {
  const { user, isPending: sessionPending } = useSession()
  const cart = useCart()
  const { setQuantity } = useCartMutations()

  const add = (skuId: string, onAdded: () => void) => {
    if (user === null) {
      const result = addToGuestCart(skuId)
      if (result === 'ADDED') return onAdded()
      return fail(result === 'CART_FULL' ? cartFullMessage : LINE_LIMIT)
    }
    const current = cart.data?.items.find((line) => line.skuId === skuId)?.quantity ?? 0
    if (current >= MAX_LINE_QUANTITY) return fail(LINE_LIMIT)
    setQuantity.mutate(
      { skuId, quantity: current + 1 },
      { onSuccess: onAdded, onError: (error) => fail(cartErrorMessage(error)) },
    )
  }

  const adding = setQuantity.isPending
  const waiting = sessionPending || (user !== null && cart.isPending) || adding
  return { add, adding, waiting }
}
