import { Button } from '@/components/ui/button.tsx'
import { Disclosure } from '@/components/ui/disclosure.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { Stars } from '@/components/ui/rating.tsx'
import type { ProductReview, ReviewPage } from '@/features/reviews/api/reviews-api.ts'
import { useReviews } from '@/features/reviews/api/use-reviews.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatAverage } from '@/utils/format-rating.ts'
import { MyReview } from './my-review.tsx'

/** Điểm ngay dưới tên sản phẩm; chưa có đánh giá thì để trống. */
export function RatingLine({ slug }: { slug: string }) {
  const rating = useReviews(slug).data?.pages[0]?.summary.rating
  if (!rating) return null
  return (
    <>
      <Stars value={Math.round(rating.average)} />{' '}
      <span className="ml-1">
        {formatAverage(rating.average)} · {rating.count} đánh giá
      </span>
    </>
  )
}

/** Đánh giá trên trang chi tiết (WEB-25, FR-REV-02 → 04): điểm, số theo mức sao, danh sách. */
export function ReviewSection({ slug }: { slug: string }) {
  const reviews = useReviews(slug)
  const count = reviews.data?.pages[0]?.summary.rating?.count
  return (
    <section aria-label="Đánh giá" className="pt-6">
      <Disclosure
        title={
          <h2 className="inline font-medium">Đánh giá{count !== undefined && ` (${count})`}</h2>
        }
      >
        <div className="space-y-6">
          {reviews.isPending ? null : reviews.isError ? (
            <ErrorMessage what="đánh giá" error={reviews.error} />
          ) : (
            <Reviews slug={slug} reviews={reviews} pages={reviews.data.pages} />
          )}
        </div>
      </Disclosure>
    </section>
  )
}

interface ReviewsProps {
  slug: string
  reviews: ReturnType<typeof useReviews>
  pages: ReviewPage[]
}

function Reviews({ slug, reviews, pages }: ReviewsProps) {
  return (
    <>
      {pages[0] && <Summary summary={pages[0].summary} />}
      <MyReview slug={slug} />
      <ul aria-label="Đánh giá của khách" className="divide-y divide-neutral-200">
        {pages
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
  )
}

function Summary({ summary }: { summary: ReviewPage['summary'] }) {
  if (summary.rating === null) return <p>Chưa có đánh giá nào.</p>
  const { average, count } = summary.rating
  return (
    <div className="flex flex-wrap items-start gap-6">
      <p>
        <span className="text-4xl font-medium">{formatAverage(average)}</span>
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
