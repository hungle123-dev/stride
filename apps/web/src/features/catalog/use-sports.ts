import { useQuery } from '@tanstack/react-query'
import { fetchSports } from './sports-api.ts'

export const sportKeys = {
  all: ['sports'] as const,
}

/** Danh sách môn ít đổi, như cây danh mục. */
export function useSports() {
  return useQuery({
    queryKey: sportKeys.all,
    queryFn: ({ signal }) => fetchSports(signal),
    staleTime: 5 * 60 * 1000,
  })
}
