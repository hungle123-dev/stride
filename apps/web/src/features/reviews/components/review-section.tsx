import { Button } from '@/components/ui/button.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { Stars } from '@/components/ui/rating.tsx'
import type { ProductReview, ReviewPage } from '@/features/reviews/api/reviews-api.ts'
import { useReviews } from '@/features/reviews/api/use-reviews.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatAverage } from '@/utils/format-rating.ts'
import { MyReview } from './my-review.tsx'

/** Đánh giá trên trang chi tiết (WEB-25, FR-REV-02 → 04): điểm, số theo mức sao, danh sách. */
export function ReviewSection({ slug }: { slug: string }) {
  const reviews = useReviews(slug)

  return (
    <section
      aria-labelledby="danh-gia"
      className="mx-auto mt-21 max-w-[1240px] space-y-6 border-t border-neutral-200 pt-9"
    >
      <h2 id="danh-gia" className="text-2xl font-medium">
        Đánh giá
      </h2>
      {reviews.isPending ? null : reviews.isError ? (
        <ErrorMessage what="đánh giá" error={reviews.error} />
      ) : (
        <>
          <Summary summary={reviews.data.pages[0]!.summary} />
          <MyReview slug={slug} />
          <ul aria-label="Đánh giá của khách" className="divide-y divide-neutral-200">
            {reviews.data.pages
              .flatMap((page) => page.data)
              .map((review) => (
                <ReviewItem key={review.id} review={review} />
              ))}
          </ul>
          {reviews.hasNextPage && (
            <Button
              variant="secondary"
              disabled={reviews.isFetchingNextPage}
              onClick={() => void reviews.fetchNextPage()}
            >
              {reviews.isFetchingNextPage ? 'Đang tải…' : 'Xem thêm đánh giá'}
            </Button>
          )}
        </>
      )}
    </section>
  )
}

function Summary({ summary }: { summary: ReviewPage['summary'] }) {
  if (summary.rating === null) return <p>Chưa có đánh giá nào.</p>
  const { average, count } = summary.rating
  return (
    <div className="flex flex-wrap items-start gap-8">
      <p>
        <span className="font-display-caps text-6xl">{formatAverage(average)}</span>
        <span className="text-neutral-500"> / 5 · {count} đánh giá</span>
      </p>
      <dl className="grid grid-cols-[auto_8rem_auto] items-center gap-x-3 gap-y-1 text-sm">
        {summary.byStars.map(({ stars, count: n }) => (
          <div key={stars} className="contents">
            <dt>{stars} sao</dt>
            <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-neutral-200">
              <div className="h-full bg-ink" style={{ width: `${(n / count) * 100}%` }} />
            </dd>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function ReviewItem({ review }: { review: ProductReview }) {
  return (
    <li className="space-y-2 py-6">
      <p className="flex flex-wrap gap-x-3">
        <Stars value={review.rating} />
        <span className="font-medium">{review.author}</span>
        <span className="text-sm text-neutral-500">{formatDateTime(review.createdAt)}</span>
      </p>
      {/* Hiện dạng chữ, giữ xuống dòng của khách; không render HTML (docs/05 mục 4.2) */}
      {review.comment && <p className="whitespace-pre-line">{review.comment}</p>}
    </li>
  )
}
