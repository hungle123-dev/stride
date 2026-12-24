import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { AccountMenu } from '@/features/auth/index.ts'
import { CartLink } from '@/features/cart/index.ts'
import { useCategories, useSports } from '@/features/catalog/index.ts'
import { HeaderSearch } from './header-search.tsx'
import { MegaMenu } from './mega-menu.tsx'
import { MobileMenu } from './mobile-menu.tsx'
import { PromoBar } from './promo-bar.tsx'

/**
 * Header hai tầng: dải tiện ích xám (cam kết, tài khoản) và thanh chính (logo, menu giữa, tìm kiếm,
 * tim, giỏ). Màn hẹp: menu chính thành nút "Menu", ô tìm kiếm xuống hàng riêng.
 */
export function SiteHeader() {
  // Lỗi tải danh mục không chặn trang: menu vẫn có Nam, Nữ, Trẻ em, Sale và liên kết "Tất cả"
  const categories = useCategories().data ?? []
  const sports = useSports().data ?? []

  return (
    <header className="relative bg-white">
      <div className="flex h-9 items-center justify-between gap-4 bg-neutral-100 px-6 text-xs font-medium lg:px-12">
        <PromoBar />
        <AccountMenu />
      </div>
      <div className="flex flex-wrap items-center gap-x-1 border-b border-neutral-200 px-6 lg:px-12">
        <Link
          to="/"
          className="font-display-caps mr-auto flex h-15 items-center text-3xl tracking-wide lg:mr-0 lg:flex-1"
        >
          STRIDE
        </Link>
        <div className="hidden lg:block">
          <MegaMenu categories={categories} sports={sports} />
        </div>
        {/* order-last: ở màn hẹp ô tìm kiếm rơi xuống hàng dưới, kín bề ngang */}
        <div className="order-last basis-full pb-3 md:order-none md:basis-auto md:pb-0 lg:flex lg:flex-1 lg:justify-end">
          <HeaderSearch />
        </div>
        <Link
          to="/tai-khoan/yeu-thich"
          className="grid size-11 place-items-center rounded-full hover:bg-neutral-200 motion-safe:transition-colors"
        >
          <Icon name="heart" />
          <span className="sr-only">Yêu thích</span>
        </Link>
        <CartLink />
        <div className="lg:hidden">
          <MobileMenu categories={categories} />
        </div>
      </div>
    </header>
  )
}
