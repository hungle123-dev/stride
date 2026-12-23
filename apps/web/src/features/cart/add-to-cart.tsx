import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../shared/ui/button.tsx'
import type { Notice } from '../../shared/ui/notice-text.tsx'
import { useSession } from '../auth/index.ts'
import { MAX_LINE_QUANTITY } from './cart-api.ts'
import { cartErrorMessage, cartFullMessage } from './cart-errors.ts'
import { addToGuestCart } from './guest-cart.ts'
import { useCart, useCartMutations } from './use-cart.ts'

const ADDED: Notice = { tone: 'success', text: 'Đã thêm vào giỏ.' }
const LINE_LIMIT: Notice = {
  tone: 'error',
  text: `Giỏ đã có ${MAX_LINE_QUANTITY} sản phẩm size này, mức tối đa cho mỗi size.`,
}

/**
 * Nút "Thêm vào giỏ" (WEB-08). API đặt số lượng chứ không cộng dồn, nên cộng thêm 1 vào số
 * đang có trong giỏ; vì thế phải đợi giỏ tải xong mới cho bấm. Chưa đăng nhập thì thêm vào giỏ
 * tạm của trình duyệt, gộp vào giỏ server khi đăng nhập (WEB-12).
 */
export function AddToCart({ skuId }: { skuId: string | null }) {
  const { user, isPending: sessionPending } = useSession()
  const cart = useCart()
  const { setQuantity } = useCartMutations()
  const [notice, setNotice] = useState<Notice>(null)

  const add = () => {
    if (skuId === null) {
      setNotice({ tone: 'error', text: 'Hãy chọn size trước khi thêm vào giỏ.' })
      return
    }
    if (user === null) {
      const result = addToGuestCart(skuId)
      setNotice(
        result === 'ADDED'
          ? ADDED
          : result === 'LINE_LIMIT'
            ? LINE_LIMIT
            : { tone: 'error', text: cartFullMessage },
      )
      return
    }
    const current = cart.data?.items.find((line) => line.skuId === skuId)?.quantity ?? 0
    if (current >= MAX_LINE_QUANTITY) {
      setNotice(LINE_LIMIT)
      return
    }
    setNotice(null)
    setQuantity.mutate(
      { skuId, quantity: current + 1 },
      {
        onSuccess: () => setNotice(ADDED),
        onError: (error) => setNotice({ tone: 'error', text: cartErrorMessage(error) }),
      },
    )
  }

  const waiting = sessionPending || (user !== null && cart.isPending) || setQuantity.isPending
  return (
    <div>
      <Button size="block" onClick={add} disabled={waiting} aria-describedby="add-to-cart-notice">
        {setQuantity.isPending ? 'Đang thêm…' : 'Thêm vào giỏ'}
      </Button>
      <p
        id="add-to-cart-notice"
        aria-live="polite"
        className={`mt-2 min-h-5 text-sm ${notice?.tone === 'error' ? 'text-red-700' : 'text-green-800'}`}
      >
        {notice?.text}
        {notice?.tone === 'success' && (
          <>
            {' '}
            <Link to="/gio-hang" className="font-medium underline">
              Xem giỏ hàng
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
