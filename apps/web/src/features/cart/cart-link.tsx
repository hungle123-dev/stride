import { Link } from 'react-router'
import { useSession } from '../auth/index.ts'
import { useGuestItemCount } from './guest-cart.ts'
import { useCart } from './use-cart.ts'

/** Liên kết giỏ trên header kèm số món (FR-CART-04); chưa đăng nhập thì đếm giỏ tạm (WEB-12). */
export function CartLink() {
  const { user } = useSession()
  const serverCount = useCart().data?.itemCount ?? 0
  const guestCount = useGuestItemCount()
  const count = user === null ? guestCount : serverCount
  return (
    <Link to="/gio-hang" className="relative text-sm font-medium hover:underline">
      Giỏ hàng
      {count > 0 && (
        <>
          <span className="sr-only">: {count} món</span>
          <span
            aria-hidden="true"
            className="ml-1 inline-flex min-w-5 justify-center rounded-full bg-neutral-900 px-1.5 text-xs text-white"
          >
            {count}
          </span>
        </>
      )}
    </Link>
  )
}
