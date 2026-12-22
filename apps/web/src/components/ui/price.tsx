import { formatVnd } from '../../lib/format-vnd.ts'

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
      <span className="font-medium text-red-700">{formatVnd(salePrice)}</span>
      <s className="text-sm text-neutral-500">
        <span className="sr-only">Giá gốc </span>
        {formatVnd(price)}
      </s>
      {discountPercent !== null && discountPercent > 0 && (
        <span className="text-sm text-red-700">-{discountPercent}%</span>
      )}
    </span>
  )
}
