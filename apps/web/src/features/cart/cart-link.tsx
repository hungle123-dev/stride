import { Link } from 'react-router'
import { Icon } from '../../shared/ui/icon.tsx'
import { useSession } from '../auth/index.ts'
import { useGuestItemCount } from './guest-cart.ts'
import { useCart } from './use-cart.ts'

/** Biểu tượng giỏ trên header kèm số món (FR-CART-04); chưa đăng nhập thì đếm giỏ tạm (WEB-12). */
export function CartLink() {
  const { user } = useSession()
  const serverCount = useCart().data?.itemCount ?? 0
  const guestCount = useGuestItemCount()
  const count = user === null ? guestCount : serverCount
  return (
    <Link
      to="/gio-hang"
      className="relative grid size-11 place-items-center rounded-full hover:bg-neutral-200 motion-safe:transition-colors"
    >
      <Icon name="bag" />
      <span className="sr-only">Giỏ hàng</span>
      {count > 0 && (
        <>
          <span className="sr-only">: {count} món</span>
          {/* Số nằm trong lòng túi, như các cửa hàng lớn: không che biểu tượng bên cạnh */}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-[19px] text-center text-[9px] leading-none font-bold"
          >
            {count}
          </span>
        </>
      )}
    </Link>
  )
}
