import { Link } from 'react-router'
import { Logo } from '@/components/ui/logo.tsx'
import { CartLink } from '@/features/cart/index.ts'

/**
 * Header rút gọn cho trang chỉ có một việc phải làm (thanh toán, đăng nhập, đăng ký): logo, một lời
 * nhắn và giỏ. Bỏ menu, tìm kiếm để khách không bị kéo khỏi việc đó; giỏ vẫn còn để quay lại sửa đơn.
 */
export function FocusHeader({ message }: { message: string }) {
  return (
    <header className="grid h-15 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-neutral-200 bg-white px-6 lg:px-12">
      <Link to="/" className="justify-self-start">
        <Logo />
      </Link>
      <p className="text-sm text-neutral-500 max-sm:invisible">{message}</p>
      <div className="justify-self-end">
        <CartLink />
      </div>
    </header>
  )
}
