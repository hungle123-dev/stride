import { useQuery } from '@tanstack/react-query'
import { fetchRegions } from './regions-api.ts'

/** Chỉ tải khi mở form địa chỉ, nên không nằm trong JS tải ngay. */
export function useRegions() {
  return useQuery({
    queryKey: ['regions'] as const,
    queryFn: ({ signal }) => fetchRegions(signal),
    staleTime: Infinity,
  })
}
