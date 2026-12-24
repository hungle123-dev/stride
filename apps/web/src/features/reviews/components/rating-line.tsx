import { Stars } from '@/components/display/stars.tsx'
import { useReviews } from '@/features/reviews/api/use-reviews.ts'
import { formatAverage } from '@/utils/format-rating.ts'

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
