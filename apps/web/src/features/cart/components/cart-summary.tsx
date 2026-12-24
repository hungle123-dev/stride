import { useId } from 'react'
import { Link } from 'react-router'
import type { Cart } from '@/features/cart/api/cart-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { OrderTotals } from './order-totals.tsx'

/** Giỏ thu gọn bên cạnh form thanh toán (WEB-10): khách thấy mình sắp trả cho những gì. */
export function CartSummary({ cart, className = '' }: { cart: Cart; className?: string }) {
  const titleId = useId()
  return (
    <aside
      aria-labelledby={titleId}
      className={`space-y-6 rounded-xl bg-neutral-100 p-6 lg:p-9 ${className}`}
    >
      <h2 id={titleId} className="text-xl font-medium">
        Đơn hàng ({cart.itemCount} sản phẩm)
      </h2>
      <ul className="space-y-4 text-sm">
        {cart.items.map((line) => (
          <li key={line.skuId} className="flex gap-4">
            {line.image ? (
              <img
                src={line.image.url}
                alt=""
                className="size-18 shrink-0 rounded-lg bg-white object-cover"
              />
            ) : (
              <div className="size-18 shrink-0 rounded-lg bg-white" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{line.productName}</p>
              <p className="text-neutral-500">{line.colorwayName}</p>
              <p className="text-neutral-500">
                Size {line.size} · SL {line.quantity}
              </p>
            </div>
            <p className="font-medium whitespace-nowrap">{formatVnd(line.lineTotal)}</p>
          </li>
        ))}
      </ul>
      <OrderTotals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
      <Link
        to="/gio-hang"
        className="inline-block text-sm font-medium underline underline-offset-4"
      >
        Sửa giỏ hàng
      </Link>
    </aside>
  )
}
