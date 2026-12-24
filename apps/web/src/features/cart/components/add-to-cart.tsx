import { Link } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { useAddToCart } from '@/features/cart/hooks/use-add-to-cart.ts'

/** Nút "Thêm vào giỏ" (WEB-08) và dòng báo kết quả bên dưới. */
export function AddToCart({ skuId }: { skuId: string | null }) {
  const { add, adding, waiting, notice } = useAddToCart(skuId)
  return (
    <div>
      <Button size="block" onClick={add} disabled={waiting} aria-describedby="add-to-cart-notice">
        {adding ? 'Đang thêm…' : 'Thêm vào giỏ'}
      </Button>
      <p
        id="add-to-cart-notice"
        aria-live="polite"
        className={`text-sm not-empty:mt-2 ${notice?.tone === 'error' ? 'text-danger' : 'text-success'}`}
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
