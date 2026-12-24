import { formatVnd } from '@/utils/format-vnd.ts'

const TOTAL_ROW = 'mt-3 border-y border-neutral-300 py-4 font-medium'

/** Tạm tính, phí giao hàng và tổng đúng như API tính (BR-07); giao diện không tự cộng. */
export function OrderTotals({
  subtotal,
  shippingFee,
  total,
}: {
  subtotal: number
  shippingFee: number
  total: number
}) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-3">
      <dt>Tạm tính</dt>
      <dd className="text-right">{formatVnd(subtotal)}</dd>
      <dt>Phí giao hàng</dt>
      <dd className="text-right">
        {shippingFee === 0 && subtotal > 0 ? 'Miễn phí' : formatVnd(shippingFee)}
      </dd>
      <dt className={TOTAL_ROW}>Tổng cộng</dt>
      <dd className={`${TOTAL_ROW} text-right`}>{formatVnd(total)}</dd>
    </dl>
  )
}
