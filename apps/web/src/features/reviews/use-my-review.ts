import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteMyReview,
  fetchMyReview,
  saveMyReview,
  type MyReviewState,
  type ReviewInput,
} from './reviews-api.ts'
import { reviewKeys } from './use-reviews.ts'

const mineKey = (slug: string) => ['me', 'reviews', slug] as const

/** Chỉ hỏi khi đã đăng nhập: khách vãng lai không có gì để xem ở đây. */
export function useMyReview(slug: string, signedIn: boolean) {
  return useQuery({
    queryKey: mineKey(slug),
    queryFn: ({ signal }) => fetchMyReview(slug, signal),
    enabled: signedIn,
  })
}

/** Lưu hay xoá xong thì nạp lại điểm và danh sách, vì điểm đã đổi theo (BR-20). */
export function useReviewMutations(slug: string) {
  const queryClient = useQueryClient()
  const refresh = (mine: MyReviewState['review']) => {
    queryClient.setQueryData<MyReviewState>(mineKey(slug), (state) =>
      state === undefined ? state : { ...state, review: mine },
    )
    return queryClient.invalidateQueries({ queryKey: reviewKeys.all(slug) })
  }
  const save = useMutation({
    mutationFn: (input: ReviewInput) => saveMyReview(slug, input),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: () => deleteMyReview(slug),
    onSuccess: () => refresh(null),
  })
  return { save, remove }
}
