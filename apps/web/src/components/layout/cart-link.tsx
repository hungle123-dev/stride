import { Link } from 'react-router'
import { useCart } from '../../hooks/use-cart.ts'

/** Liên kết giỏ trên header kèm số món (FR-CART-04); chưa đăng nhập thì không có số. */
export function CartLink() {
  const count = useCart().data?.itemCount ?? 0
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
