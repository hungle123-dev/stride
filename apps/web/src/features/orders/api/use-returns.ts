import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchReturns, requestReturn, type ReturnLine } from './returns-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
const returnKey = (code: string) => ['me', 'returns', code] as const

export function useReturns(code: string) {
  return useQuery({
    queryKey: returnKey(code),
    queryFn: ({ signal }) => fetchReturns(code, signal),
  })
}

/** Bị từ chối (vừa quá hạn, đã gửi ở tab khác) thì tải lại để khách thấy số thật. */
export function useRequestReturn(code: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { reason: string; items: ReturnLine[] }) => requestReturn(code, body),
    onSuccess: (returns) => queryClient.setQueryData(returnKey(code), returns),
    onError: () => queryClient.invalidateQueries({ queryKey: returnKey(code) }),
  })
}
