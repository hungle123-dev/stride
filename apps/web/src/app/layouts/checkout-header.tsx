import { Link } from 'react-router'
import { CartLink } from '@/features/cart/index.ts'

/**
 * Header rút gọn ở trang thanh toán: chỉ logo, lời nhắn thanh toán an toàn và giỏ. Bỏ menu, tìm
 * kiếm để khách không bị kéo khỏi bước cuối; giỏ vẫn còn để quay lại sửa đơn.
 */
export function CheckoutHeader() {
  return (
    <header className="flex h-15 items-center gap-4 border-b border-neutral-200 bg-white px-6 lg:px-12">
      <Link to="/" className="font-display-caps mr-auto text-3xl tracking-wide">
        STRIDE
      </Link>
      <p className="hidden text-sm text-neutral-500 sm:block">
        Thanh toán an toàn · COD hoặc VNPay
      </p>
      <CartLink />
    </header>
  )
}
