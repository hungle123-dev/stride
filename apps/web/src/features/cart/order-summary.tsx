import { formatVnd } from '../../shared/format-vnd.ts'

/** Tạm tính, phí giao hàng và tổng đúng như API tính (BR-07); giao diện không tự cộng. */
export function OrderSummary({
  subtotal,
  shippingFee,
  total,
}: {
  subtotal: number
  shippingFee: number
  total: number
}) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt>Tạm tính</dt>
        <dd>{formatVnd(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Phí giao hàng</dt>
        <dd>{shippingFee === 0 && subtotal > 0 ? 'Miễn phí' : formatVnd(shippingFee)}</dd>
      </div>
      <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-bold">
        <dt>Tổng cộng</dt>
        <dd>{formatVnd(total)}</dd>
      </div>
    </dl>
  )
}
