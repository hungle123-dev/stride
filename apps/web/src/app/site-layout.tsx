import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { LoadingMessage } from '../shared/ui/loading-message.tsx'
import { SkipLink } from '../shared/ui/skip-link.tsx'
import { DemoNotice } from './demo-notice.tsx'
import { PromoBar } from './promo-bar.tsx'
import { SiteFooter } from './site-footer.tsx'
import { SiteHeader } from './site-header.tsx'

export function SiteLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-neutral-900">
      <SkipLink />
      <DemoNotice />
      <PromoBar />
      <SiteHeader />
      {/* min-h-dvh: footer luôn nằm dưới màn hình đầu tiên. Nếu không, lúc đang tải footer hiện
          trong màn hình rồi bị nội dung đẩy xuống, Lighthouse tính là dịch chuyển (CLS 0,13) */}
      <main id="main" className="mx-auto min-h-dvh w-full max-w-7xl flex-1 px-4 py-8">
        <Suspense fallback={<LoadingMessage />}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
