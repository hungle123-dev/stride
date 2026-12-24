import { formatVnd } from '@/utils/format-vnd.ts'

/** Giá bán; có giá sale thì gạch giá gốc và ghi % giảm (FR-CAT-09). */
export function Price({
  price,
  salePrice,
  discountPercent,
}: {
  price: number
  salePrice: number | null
  discountPercent: number | null
}) {
  if (salePrice === null) return <span className="font-medium">{formatVnd(price)}</span>
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="font-medium">{formatVnd(salePrice)}</span>
      {/* Xám 500 chứ không nhạt hơn: giá gạch vẫn phải đủ tương phản 4,5:1 */}
      <s className="text-neutral-500">
        <span className="sr-only">Giá gốc </span>
        {formatVnd(price)}
      </s>
      {discountPercent !== null && discountPercent > 0 && (
        <span className="font-medium text-success">Giảm {discountPercent}%</span>
      )}
    </span>
  )
}
