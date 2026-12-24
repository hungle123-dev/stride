import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { useSession } from '@/features/auth/index.ts'
import type { MyReview as MyReviewData, ReviewInput } from '@/features/reviews/api/reviews-api.ts'
import { useMyReview, useReviewMutations } from '@/features/reviews/api/use-my-review.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { messageFor } from '@/utils/message-for.ts'

const MAX_COMMENT = 2000

/** Form viết, sửa, xoá đánh giá (FR-REV-01): chỉ hiện với khách đã nhận hàng (BR-19). */
export function MyReview({ slug }: { slug: string }) {
  const { user } = useSession()
  const mine = useMyReview(slug, user !== null)
  // Ở ngoài form: form dựng lại khi vừa tạo hay vừa xoá, câu báo vẫn còn
  const [notice, setNotice] = useState<Notice>(null)
  if (user === null || mine.data === undefined) return null
  const { canReview, review } = mine.data
  if (!canReview && review === null) return null
  return (
    <div className="space-y-2">
      {/* key: xoá xong thì form về trống, như chưa từng viết */}
      <ReviewForm
        key={review === null ? 'new' : 'edit'}
        slug={slug}
        review={review}
        onNotice={setNotice}
      />
      <NoticeText notice={notice} />
    </div>
  )
}

interface ReviewFormProps {
  slug: string
  review: MyReviewData | null
  onNotice: (notice: Notice) => void
}

function ReviewForm({ slug, review, onNotice }: ReviewFormProps) {
  const { save, remove } = useReviewMutations(slug)
  const { formRef, errors, setErrors, saving, submit } = useFormSubmit(
    async (input: ReviewInput) => {
      onNotice(null)
      await save.mutateAsync(input)
      onNotice({ tone: 'success', text: 'Đã lưu đánh giá.' })
    },
  )

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const rating = Number(data.get('rating'))
    if (rating === 0) return setErrors({ fields: { rating: 'Chọn số sao.' } })
    const comment = readText(data, 'comment')
    void submit({ rating, comment: comment === '' ? null : comment })
  }

  const onDelete = async () => {
    onNotice(null)
    try {
      await remove.mutateAsync()
      onNotice({ tone: 'success', text: 'Đã xoá đánh giá.' })
    } catch (error) {
      onNotice({ tone: 'error', text: messageFor(error, {}, 'Không xoá được, hãy thử lại.') })
    }
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="viet-danh-gia"
      className="max-w-xl space-y-4 rounded border border-neutral-300 p-4"
    >
      <h3 id="viet-danh-gia" className="font-bold">
        {review ? 'Đánh giá của bạn' : 'Viết đánh giá'}
      </h3>
      {review?.isHidden && (
        <p className="text-sm text-neutral-600">Đánh giá này đang bị ẩn, khách khác không thấy.</p>
      )}
      <FormAlert message={errors.form} />
      <RatingField initial={review?.rating} error={errors.fields['rating']} />
      <CommentField initial={review?.comment ?? ''} error={errors.fields['comment']} />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : review ? 'Lưu đánh giá' : 'Gửi đánh giá'}
        </Button>
        {review && (
          <Button variant="danger-link" disabled={remove.isPending} onClick={() => void onDelete()}>
            Xoá đánh giá
          </Button>
        )}
      </div>
    </form>
  )
}

/** Radio thật: Tab vào nhóm, mũi tên đổi số sao, trình đọc màn hình đọc "4 sao, 4 trên 5". */
function RatingField({
  initial,
  error,
}: {
  initial: number | undefined
  error?: string | undefined
}) {
  return (
    <fieldset aria-describedby={error ? 'rating-error' : undefined}>
      <legend className="text-sm font-medium">Số sao</legend>
      <div className="mt-1 flex flex-wrap gap-4">
        {[1, 2, 3, 4, 5].map((stars) => (
          <label key={stars} className="flex items-center gap-1">
            <input
              type="radio"
              name="rating"
              value={stars}
              defaultChecked={initial === stars}
              aria-invalid={error ? true : undefined}
            />
            {stars} sao
          </label>
        ))}
      </div>
      {error && (
        <p id="rating-error" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}

function CommentField({ initial, error }: { initial: string; error?: string | undefined }) {
  return (
    <div className="space-y-1">
      <label htmlFor="review-comment" className="block text-sm font-medium">
        Nhận xét (không bắt buộc)
      </label>
      <textarea
        id="review-comment"
        name="comment"
        rows={4}
        maxLength={MAX_COMMENT}
        defaultValue={initial}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'comment-error' : undefined}
        className="block w-full rounded border border-neutral-300 px-3 py-2 aria-invalid:border-red-600"
      />
      {error && (
        <p id="comment-error" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
