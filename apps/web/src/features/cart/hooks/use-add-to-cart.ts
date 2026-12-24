import { useState } from 'react'
import type { Notice } from '@/components/feedback/notice-text.tsx'
import { useSession } from '@/features/auth/index.ts'
import { MAX_LINE_QUANTITY } from '@/features/cart/api/cart-api.ts'
import { useCart, useCartMutations } from '@/features/cart/api/use-cart.ts'
import { addToGuestCart } from '@/features/cart/stores/guest-cart.ts'
import { cartErrorMessage, cartFullMessage } from '@/features/cart/utils/cart-errors.ts'

const failure = (text: string): Notice => ({ tone: 'error', text })

const ADDED: Notice = { tone: 'success', text: 'Đã thêm vào giỏ.' }
const LINE_LIMIT = failure(
  `Giỏ đã có ${MAX_LINE_QUANTITY} sản phẩm size này, mức tối đa cho mỗi size.`,
)

const GUEST_NOTICES: Record<ReturnType<typeof addToGuestCart>, Notice> = {
  ADDED,
  LINE_LIMIT,
  CART_FULL: failure(cartFullMessage),
}

/**
 * Thêm một sản phẩm vào giỏ (WEB-08). API đặt số lượng chứ không cộng dồn, nên cộng thêm 1 vào số
 * đang có trong giỏ; vì thế phải đợi giỏ tải xong mới cho bấm. Chưa đăng nhập thì thêm vào giỏ
 * tạm của trình duyệt, gộp vào giỏ server khi đăng nhập (WEB-12).
 */
export function useAddToCart(skuId: string | null, onAdded: () => void) {
  const { user, isPending: sessionPending } = useSession()
  const cart = useCart()
  const { setQuantity } = useCartMutations()
  const [notice, setNotice] = useState<Notice>(null)

  const add = () => {
    if (skuId === null) return setNotice(failure('Hãy chọn size trước khi thêm vào giỏ.'))
    if (user === null) {
      const result = addToGuestCart(skuId)
      if (result === 'ADDED') onAdded()
      return setNotice(GUEST_NOTICES[result])
    }

    // Giỏ tải lỗi thì không biết đang có mấy đôi: ghi đè có thể làm giảm số đã chọn
    if (cart.data === undefined) {
      void cart.refetch()
      return setNotice(failure(cartErrorMessage(null)))
    }
    const current = cart.data.items.find((line) => line.skuId === skuId)?.quantity ?? 0
    if (current >= MAX_LINE_QUANTITY) return setNotice(LINE_LIMIT)
    setNotice(null)
    setQuantity.mutate(
      { skuId, quantity: current + 1 },
      {
        onSuccess: () => {
          setNotice(ADDED)
          onAdded()
        },
        onError: (error) => setNotice(failure(cartErrorMessage(error))),
      },
    )
  }

  const adding = setQuantity.isPending
  const waiting = sessionPending || (user !== null && cart.isPending) || adding
  return { add, adding, waiting, notice }
}
