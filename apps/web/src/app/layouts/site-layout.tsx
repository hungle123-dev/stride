import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { SkipLink } from '@/components/ui/skip-link.tsx'
import { SiteFooter } from './site-footer.tsx'
import { SiteHeader } from './site-header.tsx'

export function SiteLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <SiteHeader />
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
      <SiteFooter />
    </div>
  )
}
