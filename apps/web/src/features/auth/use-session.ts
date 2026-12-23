import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { onSessionChange, refreshSession, type SessionUser } from '../../shared/api-client.ts'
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

/** Dữ liệu riêng của người dùng nằm dưới khoá ['me', …] và bị xoá khi đăng xuất. */
export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      queryClient.setQueryData(sessionKeys.all, null)
      queryClient.removeQueries({ queryKey: ['me'] })
    },
  })
}
