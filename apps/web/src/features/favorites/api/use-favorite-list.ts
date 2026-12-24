import { useQuery } from '@tanstack/react-query'
import { fetchFavorites } from './favorite-list-api.ts'
import { favoriteKeys } from './use-favorites.ts'

/** Bấm tim ở đâu cũng làm mới danh sách này (`favoriteKeys.all`, use-favorites.ts). */
export function useFavorites(page: number) {
  return useQuery({
    queryKey: favoriteKeys.list(page),
    queryFn: ({ signal }) => fetchFavorites(page, signal),
  })
}
