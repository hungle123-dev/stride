import { Navigate, Outlet, useLocation } from 'react-router'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { useSession } from '@/features/auth/api/use-session.ts'
import { loginPath } from '@/features/auth/utils/auth-links.ts'

/**
 * Route cha của các trang cần đăng nhập: chưa đăng nhập thì sang trang đăng nhập rồi quay lại
 * đúng trang, kể cả query string. API vẫn tự chặn; kiểm ở đây để khách không thấy lỗi 401.
 */
export function RequireLogin() {
  const { user, isPending, error } = useSession()
  const location = useLocation()

  if (isPending) return <LoadingMessage />
  // Server lỗi lúc hỏi phiên: chưa biết là ai, nên giữ trang thay vì đẩy sang đăng nhập
  if (error) {
    return (
      <div className="p-6">
        <ErrorMessage what="phiên đăng nhập" error={error} />
      </div>
    )
  }
  if (user === null) return <Navigate to={loginPath(location)} replace />
  return <Outlet />
}
