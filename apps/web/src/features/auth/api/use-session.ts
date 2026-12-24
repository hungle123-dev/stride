import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { onSessionChange, refreshSession, type SessionUser } from '@/lib/api-client.ts'
import { toast } from '@/lib/toast.ts'
import { logout } from './auth-api.ts'

export const sessionKeys = {
  all: ['session'] as const,
}

/**
 * Người dùng đang đăng nhập, hoặc null. Lần đầu lấy bằng cookie refresh (tải lại trang vẫn
 * đăng nhập); sau đó cập nhật theo mọi lần đăng nhập, đăng xuất hay refresh thất bại.
 */
export function useSession(): { user: SessionUser | null; isPending: boolean } {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: sessionKeys.all,
    queryFn: refreshSession,
    staleTime: Infinity,
    retry: false,
  })
  useEffect(
    () => onSessionChange((user) => queryClient.setQueryData(sessionKeys.all, user)),
    [queryClient],
  )
  return { user: query.data ?? null, isPending: query.isPending }
}

const PRIVATE_PAGE = /^\/(?:tai-khoan|admin|thanh-toan|dat-hang-thanh-cong)/

/**
 * Đăng xuất theo ý khách. Đang ở trang riêng thì về trang chủ trước khi xoá phiên, nếu không
 * `RequireLogin` đẩy khách sang trang đăng nhập như thể phiên bị hết hạn.
 */
export function useSignOut() {
  const { mutate, isPending } = useLogout()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const signOut = async () => {
    // flushSync: trang cũ phải rời hẳn trước khi xoá phiên, không chờ React chuyển trang dần
    if (PRIVATE_PAGE.test(pathname)) await navigate('/', { flushSync: true })
    mutate()
    toast('Đã đăng xuất')
  }
  return { signOut: () => void signOut(), isPending }
}

/** Dữ liệu riêng của người dùng nằm dưới khoá ['me', …] và bị xoá khi đăng xuất. */
function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      queryClient.setQueryData(sessionKeys.all, null)
      queryClient.removeQueries({ queryKey: ['me'] })
    },
  })
}
