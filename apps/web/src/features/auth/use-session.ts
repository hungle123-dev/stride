import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { logout } from './auth-api.ts'
import { onSessionChange, refreshSession, type SessionUser } from '../../shared/api-client.ts'

export const SESSION_KEY = ['session'] as const

/**
 * Người dùng đang đăng nhập, hoặc null. Lần đầu lấy bằng cookie refresh (tải lại trang vẫn
 * đăng nhập); sau đó cập nhật theo mọi lần đăng nhập, đăng xuất hay refresh thất bại.
 */
export function useSession(): { user: SessionUser | null; isPending: boolean } {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: SESSION_KEY,
    queryFn: refreshSession,
    staleTime: Infinity,
    retry: false,
  })
  useEffect(
    () => onSessionChange((user) => queryClient.setQueryData(SESSION_KEY, user)),
    [queryClient],
  )
  return { user: query.data ?? null, isPending: query.isPending }
}

/** Dữ liệu riêng của người dùng nằm dưới khoá ['me', …] và bị xoá khi đăng xuất. */
export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      queryClient.setQueryData(SESSION_KEY, null)
      queryClient.removeQueries({ queryKey: ['me'] })
    },
  })
}
