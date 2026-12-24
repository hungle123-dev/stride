import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { ConfirmDialog } from '@/components/ui/confirm-dialog.tsx'
import { FIELD_ERROR_CLASS, LABEL_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-class.ts'
import { FormAlert } from '@/components/ui/form-alert.tsx'
import { useSession } from '@/features/auth/index.ts'
import type { MyReview as MyReviewData, ReviewInput } from '@/features/reviews/api/reviews-api.ts'
import { useMyReview, useReviewMutations } from '@/features/reviews/api/use-my-review.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { toast } from '@/lib/toast.ts'
import { readText } from '@/utils/form-data.ts'
import { messageFor } from '@/utils/message-for.ts'

const MAX_COMMENT = 2000

/** Form viết, sửa, xoá đánh giá (FR-REV-01): chỉ hiện với khách đã nhận hàng (BR-19). */
export function MyReview({ slug }: { slug: string }) {
  const { user } = useSession()
  const mine = useMyReview(slug, user !== null)
  if (user === null || mine.data === undefined) return null
  const { canReview, review } = mine.data
  if (!canReview && review === null) return null
  return (
    // key: xoá xong thì form về trống, như chưa từng viết
    <ReviewForm key={review === null ? 'new' : 'edit'} slug={slug} review={review} />
  )
}

interface ReviewFormProps {
  slug: string
  review: MyReviewData | null
}

function ReviewForm({ slug, review }: ReviewFormProps) {
  const { save, remove } = useReviewMutations(slug)
  const { formRef, errors, setErrors, saving, submit } = useFormSubmit(
    async (input: ReviewInput) => {
      await save.mutateAsync(input)
      toast('Đã lưu đánh giá')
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

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="viet-danh-gia"
      className="max-w-xl space-y-6 rounded-xl border border-neutral-200 p-6"
    >
      <h3 id="viet-danh-gia" className="text-xl font-medium">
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
        {review && <DeleteReview remove={remove} />}
      </div>
    </form>
  )
}

/** Nhận xét đã viết không lấy lại được, nên hỏi lại trước khi xoá. */
function DeleteReview({ remove }: { remove: ReturnType<typeof useReviewMutations>['remove'] }) {
  const [confirming, setConfirming] = useState(false)
  const onDelete = async () => {
    try {
      await remove.mutateAsync()
      toast('Đã xoá đánh giá')
    } catch (error) {
      toast(messageFor(error, {}, 'Không xoá được, hãy thử lại.'), { tone: 'error' })
    }
  }

  return (
    <>
      <Button variant="danger-link" disabled={remove.isPending} onClick={() => setConfirming(true)}>
        Xoá đánh giá
      </Button>
      {confirming && (
        <ConfirmDialog
          title="Xoá đánh giá của bạn?"
          text="Số sao và nhận xét sẽ mất. Bạn vẫn viết lại được đánh giá mới."
          confirmLabel="Xoá đánh giá"
          onConfirm={() => void onDelete()}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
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
          <label key={stars} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="rating"
              value={stars}
              defaultChecked={initial === stars}
              className="size-4 accent-ink"
              aria-invalid={error ? true : undefined}
            />
            {stars} sao
          </label>
        ))}
      </div>
      {error && (
        <p id="rating-error" className={FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </fieldset>
  )
}

function CommentField({ initial, error }: { initial: string; error?: string | undefined }) {
  return (
    <div className="space-y-1">
      <label htmlFor="review-comment" className={LABEL_CLASS}>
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
        className={TEXTAREA_CLASS}
      />
      {error && (
        <p id="comment-error" className={FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  )
}
