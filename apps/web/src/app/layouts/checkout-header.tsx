import { Link } from 'react-router'
import { Logo } from '@/components/display/logo.tsx'
import { CartLink } from '@/features/cart/index.ts'

/**
 * Header rút gọn ở trang thanh toán: chỉ logo, lời nhắn thanh toán an toàn và giỏ. Bỏ menu, tìm
 * kiếm để khách không bị kéo khỏi bước cuối; giỏ vẫn còn để quay lại sửa đơn.
 */
export function CheckoutHeader() {
  return (
    <header className="grid h-15 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-neutral-200 bg-white px-6 lg:px-12">
      <Link to="/" className="justify-self-start">
        <Logo />
      </Link>
      <p className="text-sm text-neutral-500 max-sm:invisible">
        Thanh toán an toàn · COD hoặc VNPay
      </p>
      <div className="justify-self-end">
        <CartLink />
      </div>
    </header>
  )
}
