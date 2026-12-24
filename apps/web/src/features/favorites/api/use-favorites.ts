import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/features/auth/index.ts'
import { fetchFavoriteSlugs, setFavorite } from './favorites-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const favoriteKeys = {
  all: ['me', 'favorites'] as const,
  slugs: () => [...favoriteKeys.all, 'slugs'] as const,
  list: (page: number) => [...favoriteKeys.all, 'list', page] as const,
}

/** Chưa đăng nhập thì không hỏi server: mọi nút tim đều chưa bấm. */
export function useFavoriteSlugs() {
  const { user } = useSession()
  return useQuery({
    queryKey: favoriteKeys.slugs(),
    queryFn: ({ signal }) => fetchFavoriteSlugs(signal),
    enabled: user !== null,
    select: (slugs) => new Set(slugs),
  })
}

/**
 * Tô hay bỏ tô nút tim ngay khi bấm, không chờ server; server từ chối (đủ 100 sản phẩm) thì trả
 * về như cũ. Xong thì tải lại cả danh sách lẫn slug, vì trang "Yêu thích" có thể đang mở.
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: setFavorite,
    onMutate: async ({ slug, favorite }) => {
      await queryClient.cancelQueries({ queryKey: favoriteKeys.slugs() })
      const before = queryClient.getQueryData<string[]>(favoriteKeys.slugs())
      queryClient.setQueryData<string[]>(favoriteKeys.slugs(), (slugs = []) =>
        favorite ? [slug, ...slugs.filter((s) => s !== slug)] : slugs.filter((s) => s !== slug),
      )
      return { before }
    },
    onError: (_error, _input, context) => {
      queryClient.setQueryData(favoriteKeys.slugs(), context?.before)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: favoriteKeys.all }),
  })
}
