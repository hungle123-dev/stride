import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import {
  onSessionChange,
  refreshSession,
  retryTransient,
  type Permission,
  type SessionUser,
} from '@/lib/api-client.ts'
import { changeEmail, logout, updateName } from './auth-api.ts'

export const sessionKeys = {
  all: ['session'] as const,
}

/**
 * Người dùng đang đăng nhập, hoặc null. Lần đầu lấy bằng cookie refresh (tải lại trang vẫn
 * đăng nhập); sau đó `useSessionSync` cập nhật theo mọi lần đăng nhập, đăng xuất hay refresh.
 * `error` khác null là chưa biết có phiên hay không (server lỗi), không phải chưa đăng nhập.
 */
export function useSession() {
  const query = useQuery({
    queryKey: sessionKeys.all,
    queryFn: refreshSession,
    staleTime: Infinity,
    retry: retryTransient,
  })
  return {
    user: query.data ?? null,
    isPending: query.isPending,
    error: query.data === undefined ? query.error : null,
    refetch: query.refetch,
  }
}

/** Người đang đăng nhập có quyền này không; API vẫn tự kiểm, đây chỉ để ẩn thứ bấm vào sẽ lỗi. */
export function useCan(permission: Permission): boolean {
  return useSession().user?.permissions.includes(permission) ?? false
}

/**
 * Nối phiên của `api-client` vào cache, gắn một lần ở `AppProvider`. Dữ liệu riêng nằm dưới khoá
 * ['me', …]: người đang đăng nhập đổi hay hết phiên thì xoá, để người sau không thấy.
 */
export function useSessionSync(): void {
  const queryClient = useQueryClient()
  useEffect(
    () =>
      onSessionChange((user) => {
        const before = queryClient.getQueryData<SessionUser | null>(sessionKeys.all)
        queryClient.setQueryData(sessionKeys.all, user)
        if (before && before.id !== user?.id) queryClient.removeQueries({ queryKey: ['me'] })
      }),
    [queryClient],
  )
}

const logoutKey = ['logout'] as const

export function useLogout() {
  return useMutation({ mutationKey: logoutKey, mutationFn: logout })
}

/** Lần đăng xuất vừa rồi máy chủ không nhận: tải lại trang sẽ vào lại phiên cũ. */
export function useLogoutFailed(): boolean {
  const states = useMutationState({
    filters: { mutationKey: logoutKey },
    select: (mutation) => mutation.state.status,
  })
  return states.at(-1) === 'error'
}

export function useUpdateName() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateName,
    onSuccess: (user) => queryClient.setQueryData(sessionKeys.all, user),
  })
}

export function useChangeEmail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: changeEmail,
    onSuccess: (user) => queryClient.setQueryData(sessionKeys.all, user),
  })
}
