import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { RatingInput } from '@/components/forms/rating-input.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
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

const DELETE_ERRORS = { REVIEW_NOT_ALLOWED: 'Đánh giá đang bị ẩn nên không xoá được.' }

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
      onNotice({
        tone: 'error',
        text: messageFor(error, DELETE_ERRORS, 'Không xoá được, hãy thử lại.'),
      })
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
      <ReviewFields review={review} errors={errors.fields} />
      <ReviewActions
        saving={saving}
        existing={review !== null}
        removing={remove.isPending}
        onDelete={() => void onDelete()}
      />
    </form>
  )
}

function ReviewFields({
  review,
  errors,
}: {
  review: MyReviewData | null
  errors: Partial<Record<string, string>>
}) {
  return (
    <>
      <RatingInput initial={review?.rating} error={errors['rating']} />
      <Textarea
        label="Nhận xét (không bắt buộc)"
        name="comment"
        rows={4}
        maxLength={MAX_COMMENT}
        defaultValue={review?.comment ?? ''}
        error={errors['comment']}
      />
    </>
  )
}

interface ReviewActionsProps {
  saving: boolean
  /** Đang sửa đánh giá đã có: thêm nút xoá. */
  existing: boolean
  removing: boolean
  onDelete: () => void
}

function ReviewActions({ saving, existing, removing, onDelete }: ReviewActionsProps) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="flex items-center gap-4">
      <Button type="submit" disabled={saving}>
        {saving ? 'Đang lưu…' : existing ? 'Lưu đánh giá' : 'Gửi đánh giá'}
      </Button>
      {existing && (
        <Button variant="danger-link" disabled={removing} onClick={() => setConfirming(true)}>
          Xoá đánh giá
        </Button>
      )}
      {confirming && (
        <ConfirmDialog
          title="Xoá đánh giá?"
          description="Số sao và nhận xét của bạn sẽ mất, không khôi phục được."
          action="Xoá"
          destructive
          onClose={() => setConfirming(false)}
          onConfirm={onDelete}
        />
      )}
    </div>
  )
}
