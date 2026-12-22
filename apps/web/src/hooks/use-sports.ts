import { useQuery } from '@tanstack/react-query'
import { fetchSports } from '../api/sports.ts'

/** Danh sách môn ít đổi, như cây danh mục. */
export function useSports() {
  return useQuery({
    queryKey: ['sports'],
    queryFn: ({ signal }) => fetchSports(signal),
    staleTime: 5 * 60 * 1000,
  })
}
