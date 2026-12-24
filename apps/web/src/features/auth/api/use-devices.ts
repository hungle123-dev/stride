import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDevices, signOutDevices } from './devices-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const deviceKeys = {
  all: ['me', 'devices'] as const,
}

export function useDevices() {
  return useQuery({ queryKey: deviceKeys.all, queryFn: ({ signal }) => fetchDevices(signal) })
}

export function useSignOutDevices() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: signOutDevices,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: deviceKeys.all }),
  })
}
