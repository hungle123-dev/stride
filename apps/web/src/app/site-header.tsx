import { Link } from 'react-router'
import { AccountMenu } from '../features/auth/account-menu.tsx'
import { CartLink } from '../features/cart/cart-link.tsx'
import { useCategories } from '../features/catalog/use-categories.ts'
import { useSports } from '../features/catalog/use-sports.ts'
import { MegaMenu } from './mega-menu.tsx'
import { MobileMenu } from './mobile-menu.tsx'

export function SiteHeader() {
  // Lỗi tải danh mục không chặn trang: menu vẫn có Nam, Nữ, Trẻ em, Sale và liên kết "Tất cả"
  const categories = useCategories().data ?? []
  const sports = useSports().data ?? []

  return (
    <header className="relative border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link to="/" className="text-xl font-black tracking-tight">
          STRIDE
        </Link>
        <div className="hidden md:block">
          <MegaMenu categories={categories} sports={sports} />
        </div>
        <div className="flex items-center gap-4">
          <AccountMenu />
          <CartLink />
          <div className="md:hidden">
            <MobileMenu categories={categories} />
          </div>
        </div>
      </div>
    </header>
  )
}
