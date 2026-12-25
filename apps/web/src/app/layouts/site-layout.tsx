import { lazy, Suspense } from 'react'
import { Outlet, useLocation } from 'react-router'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { SkipLink } from '@/components/navigation/skip-link.tsx'
import { ResumeFavorite } from '@/features/favorites/index.ts'
import { SiteHeader } from './site-header.tsx'

// Footer luôn nằm dưới màn hình đầu tiên nên tải sau, bớt JS phải tải ngay
const SiteFooter = lazy(() =>
  import('./site-footer.tsx').then((module) => ({ default: module.SiteFooter })),
)

export function SiteLayout() {
  const { pathname } = useLocation()
  return (
    // Thanh mua dính đáy ở màn hẹp (chi tiết, giỏ) không được che mất cuối footer
    <div className="flex min-h-dvh flex-col max-lg:has-[[data-buy-bar]]:pb-24">
      <SkipLink />
      <SiteHeader key={pathname} />
      {/* min-h-dvh: footer luôn nằm dưới màn hình đầu tiên. Nếu không, lúc đang tải footer hiện
          trong màn hình rồi bị nội dung đẩy xuống, Lighthouse tính là dịch chuyển (CLS 0,13) */}
      <main
        id="main"
        className="mx-auto min-h-dvh w-full max-w-[1440px] flex-1 px-6 pt-6 pb-15 lg:px-12"
      >
        <Suspense fallback={<LoadingMessage />}>
          <ResumeFavorite />
          <Outlet />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <SiteFooter />
      </Suspense>
    </div>
  )
}
