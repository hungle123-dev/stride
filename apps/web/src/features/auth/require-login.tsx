import { Navigate, Outlet, useLocation } from 'react-router'
import { loginPath } from './auth-links.ts'
import { useSession } from './use-session.ts'

/**
 * Route cha của các trang cần đăng nhập: chưa đăng nhập thì sang trang đăng nhập rồi quay lại
 * đúng trang, kể cả query string. API vẫn tự chặn; kiểm ở đây để khách không thấy lỗi 401.
 */
export function RequireLogin() {
  const { user, isPending } = useSession()
  const location = useLocation()

  if (isPending) return <p>Đang tải…</p>
  if (user === null) return <Navigate to={loginPath(location)} replace />
  return <Outlet />
}
