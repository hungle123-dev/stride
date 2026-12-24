import { useState } from 'react'
import { Link } from 'react-router'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Logo } from '@/components/display/logo.tsx'
import { AccountMenu } from '@/features/auth/index.ts'
import { CartLink } from '@/features/cart/index.ts'
import { useCategories, useSports } from '@/features/catalog/index.ts'
import { HeaderSearch } from './header-search.tsx'
import { MegaMenu } from './mega-menu.tsx'
import { MobileMenu } from './mobile-menu.tsx'
import { PromoBar } from './promo-bar.tsx'

const ICON_LINK =
  'size-11 place-items-center rounded-full hover:bg-neutral-200 motion-safe:transition-colors'

/**
 * Header hai tầng: dải tiện ích sẫm (cam kết, tài khoản) và thanh chính (logo, menu giữa, tìm kiếm,
 * tim, giỏ, tài khoản). Màn hẹp chỉ còn logo, tìm kiếm, giỏ, menu; phần còn lại nằm trong menu.
 */
export function SiteHeader() {
  // Lỗi tải danh mục không chặn trang: menu vẫn có Nam, Nữ, Trẻ em, Sale và liên kết "Tất cả"
  const categories = useCategories().data ?? []
  const sports = useSports().data ?? []
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    // z-20: bảng mega menu nằm trên thanh công cụ dính của trang danh sách
    <header className="relative z-20 bg-white">
      <div className="hidden h-9 items-center justify-between gap-4 bg-ink px-6 text-xs font-medium text-white md:flex lg:px-12">
        <PromoBar />
        <AccountMenu />
      </div>
      <div className="flex flex-wrap items-center gap-x-1 px-6 md:border-b md:border-neutral-200 lg:px-12">
        <div className="mr-auto lg:mr-0 lg:flex-1">
          <Link to="/" className="inline-flex h-15 items-center">
            <Logo />
          </Link>
        </div>
        <div className="hidden lg:block">
          <MegaMenu categories={categories} sports={sports} />
        </div>
        <IconButton
          label="Mở ô tìm kiếm"
          aria-expanded={searchOpen}
          aria-controls="header-search"
          onClick={() => setSearchOpen((open) => !open)}
          className="md:hidden"
        >
          <Icon name="search" />
        </IconButton>
        {/* order-last: ở màn hẹp ô tìm kiếm rơi xuống hàng dưới, kín bề ngang */}
        <div
          id="header-search"
          className={`${searchOpen ? '' : 'max-md:hidden'} order-last basis-full pb-3 md:order-none md:basis-auto md:pb-0 lg:flex lg:flex-1 lg:justify-end`}
        >
          <HeaderSearch />
        </div>
        <Link to="/tai-khoan/yeu-thich" className={`hidden md:grid ${ICON_LINK}`}>
          <Icon name="heart" />
          <span className="sr-only">Yêu thích</span>
        </Link>
        <CartLink />
        <Link to="/tai-khoan/don-hang" className={`hidden md:grid ${ICON_LINK}`}>
          <Icon name="user" />
          <span className="sr-only">Tài khoản của tôi</span>
        </Link>
        <div className="lg:hidden">
          <MobileMenu categories={categories} />
        </div>
      </div>
    </header>
  )
}
