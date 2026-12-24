import { lazy, Suspense } from 'react'
import { Outlet, useLocation } from 'react-router'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { SkipLink } from '@/components/ui/skip-link.tsx'
import { useHideOnScroll } from '@/hooks/use-hide-on-scroll.ts'
import { SiteHeader } from './site-header.tsx'

const FocusHeader = lazy(async () => ({
  default: (await import('./focus-header.tsx')).FocusHeader,
}))
// Luôn nằm dưới màn hình đầu (main cao tối thiểu một màn hình) nên tải riêng không làm trang nhảy
const SiteFooter = lazy(async () => ({ default: (await import('./site-footer.tsx')).SiteFooter }))

/** Trang chỉ có một việc phải làm: header rút gọn kèm lời nhắn, không footer (mock UI-06). */
const FOCUS_PAGES: Partial<Record<string, string>> = {
  '/thanh-toan': 'Thanh toán an toàn · COD hoặc VNPay',
  '/dang-nhap': 'Giỏ hàng của bạn được giữ nguyên',
  '/dang-ky': 'Giỏ hàng của bạn được giữ nguyên',
}

export function SiteLayout() {
  const { pathname } = useLocation()
  const focus = FOCUS_PAGES[pathname]
  const layout = useHideOnScroll()
  return (
    // Thanh mua dính đáy ở màn hẹp (chi tiết, giỏ) không được che mất cuối footer.
    // --sticky-top: chỗ header dính đang chiếm, để thứ khác dính ngay dưới nó
    <div
      ref={layout}
      className={`group/site flex min-h-dvh flex-col max-lg:has-[[data-buy-bar]]:pb-24 ${
        focus
          ? '[--sticky-top:0rem]'
          : '[--sticky-top:3.75rem] data-header-hidden:[--sticky-top:0rem]'
      }`}
    >
      <SkipLink />
      {focus ? (
        // Giữ đúng chiều cao header trong lúc tải
        <Suspense fallback={<div className="h-15 border-b border-neutral-200" />}>
          <FocusHeader message={focus} />
        </Suspense>
      ) : (
        <SiteHeader />
      )}
      {/* min-h-dvh: footer luôn nằm dưới màn hình đầu tiên. Nếu không, lúc đang tải footer hiện
          trong màn hình rồi bị nội dung đẩy xuống, Lighthouse tính là dịch chuyển (CLS 0,13) */}
      <main
        id="main"
        className="mx-auto min-h-dvh w-full max-w-[1440px] flex-1 px-6 pt-6 pb-15 lg:px-12"
      >
        <Suspense fallback={<LoadingMessage />}>
          <Outlet />
        </Suspense>
      </main>
      {!focus && (
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
      )}
    </div>
  )
}
