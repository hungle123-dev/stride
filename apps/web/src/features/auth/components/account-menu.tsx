import { lazy, Suspense } from 'react'
import { Link, useLocation } from 'react-router'
import { useSession } from '@/features/auth/api/use-session.ts'
import { loginPath, registerPath } from '@/features/auth/utils/auth-links.ts'

// Chỉ khách đã đăng nhập mới cần, mà lúc đó còn phải chờ API trả phiên
const MemberMenu = lazy(async () => ({ default: (await import('./member-menu.tsx')).MemberMenu }))
const PLACEHOLDER = <span className="inline-block w-24" aria-hidden="true" />

/**
 * Góc phải dải tiện ích. Chưa đăng nhập: "Tham gia", "Đăng nhập", kèm trang đang xem để quay lại.
 * Đã đăng nhập: tên và menu tài khoản.
 */
export function AccountMenu() {
  const { user, isPending } = useSession()
  const location = useLocation()

  // Chưa biết đã đăng nhập chưa: giữ chỗ để header không nhảy
  if (isPending) return PLACEHOLDER

  if (user === null) {
    return (
      <nav aria-label="Tài khoản" className="ml-auto flex shrink-0 items-center gap-3">
        <Link to={registerPath(location)} className="hover:text-neutral-500">
          Tham gia
        </Link>
        <span aria-hidden="true">|</span>
        <Link to={loginPath(location)} className="hover:text-neutral-500">
          Đăng nhập
        </Link>
      </nav>
    )
  }

  return (
    <Suspense fallback={PLACEHOLDER}>
      <MemberMenu user={user} />
    </Suspense>
  )
}
