import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Logo } from '@/components/display/logo.tsx'
import { CountedLink } from '@/components/navigation/counted-link.tsx'
import { AccountMenu } from '@/features/auth/index.ts'
import { CartLink } from '@/features/cart/index.ts'
import { useCategories, useSports } from '@/features/catalog/index.ts'
import { useFavoriteSlugs } from '@/features/favorites/index.ts'
import { HeaderSearch } from './header-search.tsx'
import { MegaMenu } from './mega-menu.tsx'
import { MobileMenu } from './mobile-menu.tsx'
import { PromoBar } from './promo-bar.tsx'

/**
 * Header hai tầng: dải tiện ích sẫm (cam kết, tài khoản) và thanh chính (logo, menu giữa, tìm kiếm,
 * tim, giỏ). Màn hẹp chỉ còn logo, tìm kiếm, yêu thích, giỏ, menu; phần còn lại nằm trong menu.
 */
export function SiteHeader() {
  // Lỗi tải danh mục không chặn trang: menu vẫn có Nam, Nữ, Trẻ em, Sale và liên kết "Tất cả"
  const categories = useCategories().data ?? []
  const sports = useSports().data ?? []
  const { searchOpen, searchButton, closeSearch, toggleSearch } = useHeaderSearch()
  return (
    // z-20: bảng mega menu nằm trên thanh công cụ dính của trang danh sách
    <header className="relative z-20 bg-white">
      <div className="hidden h-9 items-center justify-between gap-4 bg-ink px-6 text-xs font-medium text-white md:flex lg:px-[4vw]">
        <PromoBar />
        <AccountMenu />
      </div>
      <div className="flex flex-wrap items-center gap-x-1 border-b border-neutral-200 px-3 sm:px-6 lg:px-[4vw]">
        <div className="mr-auto lg:mr-0 lg:flex-1">
          <Link to="/" className="inline-flex h-16 lg:h-17.5 items-center">
            <Logo className="h-4 min-[360px]:h-5" />
          </Link>
        </div>
        <div className="hidden lg:block">
          <MegaMenu categories={categories} sports={sports} />
        </div>
        <div className="flex items-center justify-end gap-x-0 min-[360px]:gap-x-1 lg:flex-1">
          <IconButton
            ref={searchButton}
            label="Mở ô tìm kiếm"
            aria-expanded={searchOpen}
            aria-controls="header-search"
            onClick={toggleSearch}
          >
            <Icon name="search" />
          </IconButton>
          <FavoriteLink />
          <CartLink />
          <div className="lg:hidden">
            <MobileMenu categories={categories} />
          </div>
        </div>
        {/* order-last: ô tìm kiếm mở ra ở hàng dưới, kín bề ngang */}
        <div
          id="header-search"
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeSearch()
          }}
          className={`${searchOpen ? 'flex' : 'hidden'} order-last basis-full justify-center pb-3`}
        >
          <div className="w-full max-w-xl">
            <HeaderSearch />
          </div>
        </div>
      </div>
    </header>
  )
}

function useHeaderSearch() {
  const [params] = useSearchParams()
  const [searchOpen, setSearchOpen] = useState(() => params.has('q'))
  const searchButton = useRef<HTMLButtonElement>(null)
  const closeSearch = () => {
    setSearchOpen(false)
    searchButton.current?.focus()
  }

  const toggleSearch = () => {
    setSearchOpen(!searchOpen)
    if (!searchOpen)
      requestAnimationFrame(() =>
        document.querySelector<HTMLInputElement>('#header-search input')?.focus(),
      )
  }
  return { searchOpen, searchButton, closeSearch, toggleSearch }
}

function FavoriteLink() {
  const { data } = useFavoriteSlugs()
  return (
    <CountedLink to="/tai-khoan/yeu-thich" icon="heart" label="Yêu thích" count={data?.size ?? 0} />
  )
}
