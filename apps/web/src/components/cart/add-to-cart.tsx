import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { MAX_LINE_QUANTITY } from '../../api/cart.ts'
import { cartErrorMessage } from '../../messages/cart-errors.ts'
import { useCart, useCartMutations } from '../../hooks/use-cart.ts'
import { useSession } from '../../hooks/use-session.ts'

type Notice = { tone: 'error' | 'success'; text: string } | null

/**
 * Nút "Thêm vào giỏ" (WEB-08). API đặt số lượng chứ không cộng dồn, nên cộng thêm 1 vào số
 * đang có trong giỏ; vì thế phải đợi giỏ tải xong mới cho bấm.
 */
export function AddToCart({ skuId }: { skuId: string | null }) {
  const { user, isPending: sessionPending } = useSession()
  const cart = useCart()
  const { setQuantity } = useCartMutations()
  const [notice, setNotice] = useState<Notice>(null)
  const navigate = useNavigate()
  const location = useLocation()

  const add = () => {
    if (user === null) {
      const back = encodeURIComponent(`${location.pathname}${location.search}`)
      void navigate(`/dang-nhap?tiep=${back}`)
      return
    }
    if (skuId === null) {
      setNotice({ tone: 'error', text: 'Hãy chọn size trước khi thêm vào giỏ.' })
      return
    }
    const current = cart.data?.items.find((line) => line.skuId === skuId)?.quantity ?? 0
    if (current >= MAX_LINE_QUANTITY) {
      setNotice({
        tone: 'error',
        text: `Giỏ đã có ${MAX_LINE_QUANTITY} sản phẩm size này, mức tối đa cho mỗi size.`,
      })
      return
    }
    setNotice(null)
    setQuantity.mutate(
      { skuId, quantity: current + 1 },
      {
        onSuccess: () => setNotice({ tone: 'success', text: 'Đã thêm vào giỏ.' }),
        onError: (error) => setNotice({ tone: 'error', text: cartErrorMessage(error) }),
      },
    )
  }

  const waiting = sessionPending || (user !== null && cart.isPending) || setQuantity.isPending
  return (
    <div>
      <button
        type="button"
        onClick={add}
        disabled={waiting}
        aria-describedby="add-to-cart-notice"
        className="w-full bg-neutral-900 py-4 font-medium text-white disabled:opacity-50"
      >
        {setQuantity.isPending ? 'Đang thêm…' : 'Thêm vào giỏ'}
      </button>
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
