import { Link } from 'react-router'
import { useMyReview } from '@/features/reviews/api/use-my-review.ts'

/** Lối từ đơn đã giao tới form đánh giá; viết rồi thì là sửa (BR-20). */
export function ReviewLink({
  slug,
  styleCode,
  productName,
}: {
  slug: string
  styleCode: string
  productName: string
}) {
  const mine = useMyReview(slug, true)
  return (
    <Link
      to={`/san-pham/${slug}?mau=${styleCode}#danh-gia`}
      className="text-sm font-medium underline underline-offset-4 max-md:inline-flex max-md:min-h-11 max-md:items-center"
    >
      {mine.data?.review ? 'Sửa đánh giá' : 'Viết đánh giá'}{' '}
      <span className="sr-only">{productName}</span>
    </Link>
  )
}
