import { CountedLink } from '@/components/navigation/counted-link.tsx'
import { useSession } from '@/features/auth/index.ts'
import { useCart } from '@/features/cart/api/use-cart.ts'
import { useGuestItemCount } from '@/features/cart/stores/guest-cart.ts'

/** Biểu tượng giỏ trên header kèm số món (FR-CART-04); chưa đăng nhập thì đếm giỏ tạm (WEB-12). */
export function CartLink() {
  const { user } = useSession()
  const serverCount = useCart().data?.itemCount ?? 0
  const guestCount = useGuestItemCount()
  const count = user === null ? guestCount : serverCount
  return <CountedLink to="/gio-hang" icon="bag" label="Giỏ hàng" count={count} />
}
