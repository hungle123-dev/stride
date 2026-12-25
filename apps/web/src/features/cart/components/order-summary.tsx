import { useId, type ReactNode } from 'react'
import { useSession } from '@/features/auth/index.ts'
import type { Cart } from '@/features/cart/api/cart-api.ts'
import { useQuote } from '@/features/cart/api/use-quote.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { OrderTotals } from './order-totals.tsx'
import { PromoCodeField } from './promo-code-field.tsx'

interface OrderSummaryProps {
  cart: Cart
  quote: ReturnType<typeof useQuote>
  /** Trang thanh toán liệt kê lại hàng; trang giỏ đã liệt kê bên cạnh. */
  withLines?: boolean
  children: ReactNode
}

/** Khung "Tóm tắt đơn" của trang giỏ và thanh toán; `children` là nút của bước đó. */
export function OrderSummary({ cart, quote, withLines = false, children }: OrderSummaryProps) {
  const titleId = useId()
  const { user } = useSession()
  const { data } = quote
  return (
    <aside
      aria-labelledby={titleId}
      className="space-y-5 rounded-[10px] bg-neutral-100 p-6 lg:sticky lg:top-6"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        Tóm tắt đơn
      </h2>
      {withLines && <SummaryLines cart={cart} />}
      <OrderTotals
        subtotal={data?.subtotal ?? cart.subtotal}
        discount={data?.discount ?? 0}
        shippingFee={data?.shippingFee ?? cart.shippingFee}
        total={data?.total ?? cart.total}
        promoCode={data?.promoCode ?? null}
      />
      {/* Báo giá cần đăng nhập: khách nhập mã sau khi đăng nhập */}
      {user !== null && (
        <PromoCodeField
          code={quote.code}
          rejected={data?.rejected ?? null}
          onApply={quote.applyCode}
        />
      )}
      {children}
    </aside>
  )
}

function SummaryLines({ cart }: { cart: Cart }) {
  return (
    <ul className="space-y-4 border-b border-neutral-200 pb-4 text-sm">
      {cart.items.map((line) => (
        <li key={line.skuId} className="flex gap-3">
          {line.image ? (
            <img src={line.image.url} alt="" className="size-14 shrink-0 object-cover" />
          ) : (
            <div className="size-14 shrink-0 bg-white" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-bold">{line.productName}</p>
            <p className="text-neutral-500">
              {line.colorwayName} · {sizeLabel(line.size, 'Size ')}
            </p>
            <p className="text-neutral-500">Số lượng · {line.quantity}</p>
          </div>
          <p className="font-bold whitespace-nowrap">{formatVnd(line.lineTotal)}</p>
        </li>
      ))}
    </ul>
  )
}
