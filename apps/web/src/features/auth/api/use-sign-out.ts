import { useNavigate } from 'react-router'
import { useLogout } from './use-session.ts'

/**
 * Đăng xuất là rời đi: về trang chủ, không phải trang đăng nhập hẹn quay lại đây (người đăng nhập
 * sau sẽ bị đưa vào trang của người trước). Máy chủ không nhận thì ở lại, `RequireLogin` đưa sang
 * trang đăng nhập kèm câu báo.
 */
export function useSignOut() {
  const logout = useLogout()
  const navigate = useNavigate()
  const signOut = () =>
    void logout.mutateAsync().then(
      () => navigate('/'),
      () => undefined,
    )
  return { signOut, isPending: logout.isPending }
}
