import { Navigate, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { useSession } from '@/features/auth/api/use-session.ts'
import { loginPath } from '@/features/auth/utils/auth-links.ts'

/**
 * Route cha của các trang cần đăng nhập: chưa đăng nhập thì sang trang đăng nhập rồi quay lại
 * đúng trang, kể cả query string. API vẫn tự chặn; kiểm ở đây để khách không thấy lỗi 401.
 */
export function RequireLogin() {
  const { user, isPending, error, refetch } = useSession()
  const location = useLocation()

  if (isPending) return <LoadingMessage />
  // Server lỗi lúc hỏi phiên: chưa biết là ai, nên giữ trang thay vì đẩy sang đăng nhập
  if (error) {
    return (
      <div className="space-y-4 p-6">
        <ErrorMessage what="phiên đăng nhập" error={error} />
        <Button variant="secondary" onClick={() => void refetch()}>
          Tải lại
        </Button>
      </div>
    )
  }
  if (user === null) return <Navigate to={loginPath(location)} replace />
  return <Outlet />
}
