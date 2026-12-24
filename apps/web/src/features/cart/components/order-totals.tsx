import { formatVnd } from '@/utils/format-vnd.ts'

const TOTAL_ROW = 'mt-2 border-t border-neutral-200 pt-4 font-bold'

interface OrderTotalsProps {
  subtotal: number
  discount?: number
  shippingFee: number
  total: number
  promoCode?: string | null
}

/** Tạm tính, giảm giá, phí giao và tổng đúng như API tính (BR-07, BR-24); giao diện không tự cộng. */
export function OrderTotals({
  subtotal,
  discount = 0,
  shippingFee,
  total,
  promoCode,
}: OrderTotalsProps) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-4 text-sm">
      <dt>Tạm tính</dt>
      <dd className="text-right font-semibold">{formatVnd(subtotal)}</dd>
      {discount > 0 && (
        <>
          <dt>Ưu đãi{promoCode ? ` (${promoCode})` : ''}</dt>
          <dd className="text-right text-success">−{formatVnd(discount)}</dd>
        </>
      )}
      <dt>Giao hàng</dt>
      <dd className="text-right">
        {shippingFee === 0 && subtotal > 0 ? 'Miễn phí' : formatVnd(shippingFee)}
      </dd>
      <dt className={TOTAL_ROW}>Tổng cộng</dt>
      <dd className={`${TOTAL_ROW} text-right text-lg`}>{formatVnd(total)}</dd>
    </dl>
  )
}
