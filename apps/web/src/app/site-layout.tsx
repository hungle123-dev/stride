import { Outlet } from 'react-router'
import { PromoBar } from './promo-bar.tsx'
import { SiteFooter } from './site-footer.tsx'
import { SiteHeader } from './site-header.tsx'

export function SiteLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-neutral-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-white focus:p-2"
      >
        Bỏ qua tới nội dung chính
      </a>
      <PromoBar />
      <SiteHeader />
      {/* min-h-dvh: footer luôn nằm dưới màn hình đầu tiên. Nếu không, lúc đang tải footer hiện
          trong màn hình rồi bị nội dung đẩy xuống, Lighthouse tính là dịch chuyển (CLS 0,13) */}
      <main id="main" className="mx-auto min-h-dvh w-full max-w-7xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
